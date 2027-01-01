import { createServerFn } from '@tanstack/react-start'
import { and, desc, eq, sql } from 'drizzle-orm'
import {
  districts,
  nexusBottlenecks,
  nexusInterventions,
  nexusLearningMemory,
  nexusRuns,
  nexusSurveys,
} from '../../db/schema'
import { surveyScore } from './nexus/scientific'
import { cityReferenceFromMetrics, type ReferenceMap } from './nexus/calibration'
import { loadLLMConfig, hasLLM, callLLM } from './nexus/llmGateway'
import type { CapitalId, SurveyScores } from './nexus/types'

interface BottleneckInput {
  capital: CapitalId
  fromStage: string
  toStage: string
  drop: number
  destinationScore: number | null
  address: Record<string, unknown>
  affectedPopulation: number | null
  dataQuality: string
  independentSources: number
  uncertainty: number
  supportingEvidence: string[]
  opposingEvidence: string[]
  confidence: string
  nextDataNeed: string
}

interface LessonInput {
  missionId: string
  problem: string
  hypothesis: string
  decision: string
  intervention: string
  context: string
  baseline: string
  outcome: string
  sideEffect: string
  cause: string
  lesson: string
  rule: string
  reuseCondition: string
  reviewDate: string
  credibility: string
  humanApproval: string
}

interface SaveInput {
  geographyId: string
  timePeriod: string
  axes: { K: number | null; Q: number | null; T: number | null; R: number | null }
  coverage: number
  calibration: string
  bottlenecks: BottleneckInput[]
  lesson?: LessonInput | null
  interventions?: Record<string, unknown>[]
}

const GEO_RE = /^[A-Za-z0-9:_-]{1,80}$/
const CITY_RE = /^(osm-)?\d{1,20}$/
const str = (value: unknown, max = 4000) => (typeof value === 'string' ? value.slice(0, max) : '')
const numOrNull = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null)
const strArray = (value: unknown) => (Array.isArray(value) ? value.map((item) => String(item).slice(0, 500)) : [])

function validate(input: unknown): SaveInput {
  if (!input || typeof input !== 'object') throw new Error('Invalid input')
  const v = input as Record<string, unknown>
  if (typeof v.geographyId !== 'string' || !GEO_RE.test(v.geographyId)) throw new Error('Invalid geography')
  if (typeof v.timePeriod !== 'string' || !v.timePeriod) throw new Error('Invalid timePeriod')
  if (!v.axes || typeof v.axes !== 'object') throw new Error('Invalid axes')
  const axes = v.axes as Record<string, unknown>
  const toNum = (x: unknown) => (x === null ? null : typeof x === 'number' && Number.isFinite(x) ? x : null)
  const a = { K: toNum(axes.K), Q: toNum(axes.Q), T: toNum(axes.T), R: toNum(axes.R) }
  const coverage = typeof v.coverage === 'number' && Number.isFinite(v.coverage) ? v.coverage : 0
  const calibration = typeof v.calibration === 'string' ? v.calibration.slice(0, 40) : 'PROVISIONAL'
  const timePeriod = String(v.timePeriod).slice(0, 40)
  const bottlenecks = Array.isArray(v.bottlenecks) ? v.bottlenecks : []
  const cleaned: BottleneckInput[] = bottlenecks
    .filter((b): b is Record<string, unknown> => !!b && typeof b === 'object')
    .map((b) => ({
      capital: (typeof b.capital === 'string' ? b.capital : 'human') as CapitalId,
      fromStage: String(b.fromStage ?? ''),
      toStage: String(b.toStage ?? ''),
      drop: typeof b.drop === 'number' && Number.isFinite(b.drop) ? b.drop : 0,
      destinationScore: b.destinationScore === null ? null : (typeof b.destinationScore === 'number' ? b.destinationScore : null),
      address: (b.address && typeof b.address === 'object' ? b.address : {}) as Record<string, unknown>,
      affectedPopulation: typeof b.affectedPopulation === 'number' ? b.affectedPopulation : null,
      dataQuality: String(b.dataQuality ?? 'unknown'),
      independentSources: typeof b.independentSources === 'number' ? b.independentSources : 0,
      uncertainty: typeof b.uncertainty === 'number' ? b.uncertainty : 0,
      supportingEvidence: Array.isArray(b.supportingEvidence) ? b.supportingEvidence.map(String) : [],
      opposingEvidence: Array.isArray(b.opposingEvidence) ? b.opposingEvidence.map(String) : [],
      confidence: String(b.confidence ?? 'initial_hypothesis'),
      nextDataNeed: String(b.nextDataNeed ?? ''),
    }))

  let lesson: LessonInput | null = null
  if (v.lesson && typeof v.lesson === 'object') {
    const l = v.lesson as Record<string, unknown>
    lesson = {
      missionId: str(l.missionId, 120),
      problem: str(l.problem),
      hypothesis: str(l.hypothesis),
      decision: str(l.decision),
      intervention: str(l.intervention),
      context: str(l.context),
      baseline: str(l.baseline),
      outcome: str(l.outcome),
      sideEffect: str(l.sideEffect),
      cause: str(l.cause, 200),
      lesson: str(l.lesson),
      rule: str(l.rule),
      reuseCondition: str(l.reuseCondition),
      reviewDate: str(l.reviewDate, 40),
      credibility: str(l.credibility, 80),
      humanApproval: str(l.humanApproval, 80),
    }
  }
  const interventions = Array.isArray(v.interventions)
    ? v.interventions.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object').slice(0, 10)
    : []

  return { geographyId: v.geographyId, timePeriod, axes: a, coverage, calibration, bottlenecks: cleaned, lesson, interventions }
}

export const saveNexusRun = createServerFn({ method: 'POST' })
  .validator(validate)
  .handler(async ({ data }) => {
    const { db } = await import('../../db')
    const now = new Date().toISOString()
    const runId = `run-${crypto.randomUUID()}`
    const missionId = `district-${data.geographyId}`
    await db.insert(nexusRuns).values({
      id: runId,
      missionId,
      geographyId: data.geographyId,
      timePeriod: data.timePeriod,
      startedAt: now,
      completedAt: now,
      status: 'completed',
      axes: data.axes,
      coverage: data.coverage,
      calibration: data.calibration,
    })
    if (data.bottlenecks.length) {
      await db.insert(nexusBottlenecks).values(
        data.bottlenecks.map((b) => ({
          id: `bn-${crypto.randomUUID()}`,
          capitalId: b.capital,
          fromStage: b.fromStage,
          toStage: b.toStage,
          drop: b.drop,
          destinationScore: b.destinationScore,
          address: b.address,
          affectedPopulation: b.affectedPopulation,
          dataQuality: b.dataQuality,
          independentSources: b.independentSources,
          uncertainty: b.uncertainty,
          supportingEvidence: b.supportingEvidence,
          opposingEvidence: b.opposingEvidence,
          confidence: b.confidence,
          nextDataNeed: b.nextDataNeed,
          geographyId: data.geographyId,
          timePeriod: data.timePeriod,
        })),
      )
    }
    let lessonSaved = false
    if (data.lesson?.problem && data.lesson.lesson) {
      const existing = await db
        .select({ id: nexusLearningMemory.id })
        .from(nexusLearningMemory)
        .where(
          and(
            eq(nexusLearningMemory.missionId, data.lesson.missionId || missionId),
            eq(nexusLearningMemory.problem, data.lesson.problem),
          ),
        )
        .limit(1)
      if (!existing.length) {
        await db.insert(nexusLearningMemory).values({
          id: `lesson-${crypto.randomUUID()}`,
          ...data.lesson,
          missionId: data.lesson.missionId || missionId,
        })
        lessonSaved = true
      }
    }
    let interventionsSaved = 0
    for (const iv of data.interventions ?? []) {
      const title = str(iv.title, 400)
      const location = str(iv.location, 200) || String(data.geographyId)
      if (!title) continue
      const existing = await db
        .select({ id: nexusInterventions.id })
        .from(nexusInterventions)
        .where(and(eq(nexusInterventions.title, title), eq(nexusInterventions.location, location)))
        .limit(1)
      if (existing.length) continue
      await db.insert(nexusInterventions).values({
        id: `ivt-${crypto.randomUUID()}`,
        title,
        problem: str(iv.problem),
        bottleneckId: str(iv.bottleneckId, 200),
        capitalId: (typeof iv.capital === 'string' ? iv.capital : 'human') as CapitalId,
        location,
        targetGroup: str(iv.targetGroup),
        affectedPopulation: numOrNull(iv.affectedPopulation),
        causalHypothesis: str(iv.causalHypothesis),
        theoryOfChange: str(iv.theoryOfChange),
        mechanism: str(iv.mechanism),
        responsible: str(iv.responsible),
        partners: strArray(iv.partners),
        authority: strArray(iv.authority),
        financialSource: str(iv.financialSource),
        humanResources: str(iv.humanResources),
        legalNeeds: str(iv.legalNeeds),
        capitalCost: numOrNull(iv.capitalCost),
        maintenanceCost: numOrNull(iv.maintenanceCost),
        durationMonths: numOrNull(iv.durationMonths),
        dependencies: strArray(iv.dependencies),
        baseline: str(iv.baseline),
        outputIndicator: str(iv.outputIndicator),
        outcomeIndicator: str(iv.outcomeIndicator),
        impactIndicator: str(iv.impactIndicator),
        targetDate: str(iv.targetDate, 40),
        risks: strArray(iv.risks),
        sideEffects: strArray(iv.sideEffects),
        stopRule: str(iv.stopRule),
        successCriteria: str(iv.successCriteria),
        scaleRule: str(iv.scaleRule),
        adjustRule: str(iv.adjustRule),
        endRule: str(iv.endRule),
        lesson: str(iv.lesson),
        status: str(iv.status, 40),
        effects: (iv.effects && typeof iv.effects === 'object' ? iv.effects : {}) as Record<string, string>,
      })
      interventionsSaved++
    }
    return { runId, saved: true, lessonSaved, interventionsSaved }
  })

interface MemoryQuery {
  geographyId: string
}

function validateMemory(input: unknown): MemoryQuery {
  if (!input || typeof input !== 'object') throw new Error('Invalid input')
  const v = input as Record<string, unknown>
  if (typeof v.geographyId !== 'string' || !GEO_RE.test(v.geographyId)) throw new Error('Invalid geography')
  return { geographyId: v.geographyId }
}

export const loadNexusMemory = createServerFn({ method: 'POST' })
  .validator(validateMemory)
  .handler(async ({ data }) => {
    const { db } = await import('../../db')
    const missionId = `district-${data.geographyId}`
    const runs = await db
      .select({
        id: nexusRuns.id,
        geographyId: nexusRuns.geographyId,
        axes: nexusRuns.axes,
        coverage: nexusRuns.coverage,
        calibration: nexusRuns.calibration,
        completedAt: nexusRuns.completedAt,
        timePeriod: nexusRuns.timePeriod,
      })
      .from(nexusRuns)
      .where(eq(nexusRuns.geographyId, data.geographyId))
      .orderBy(desc(nexusRuns.completedAt))
      .limit(12)
    const areaLessons = await db
      .select()
      .from(nexusLearningMemory)
      .where(eq(nexusLearningMemory.missionId, missionId))
      .limit(30)
    const globalLessons = await db.select().from(nexusLearningMemory).limit(80)
    const seen = new Set<string>()
    const lessons = [...areaLessons, ...globalLessons].filter((lesson) => {
      if (seen.has(lesson.id)) return false
      seen.add(lesson.id)
      return true
    })
    return { runs, lessons }
  })

interface SurveyInput {
  geographyId: string
  answers: Record<string, number>
}

function validateSurvey(input: unknown): SurveyInput {
  if (!input || typeof input !== 'object') throw new Error('Invalid input')
  const v = input as Record<string, unknown>
  if (typeof v.geographyId !== 'string' || !GEO_RE.test(v.geographyId)) throw new Error('Invalid geography')
  const raw = v.answers && typeof v.answers === 'object' ? (v.answers as Record<string, unknown>) : {}
  const answers: Record<string, number> = {}
  for (let stage of ['C', 'A', 'U', 'E', 'O']) {
    for (let i = 1; i <= 3; i++) {
      const code = `${stage}${i}`
      const value = raw[code]
      if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5) answers[code] = value
    }
  }
  if (!Object.keys(answers).length) throw new Error('Empty survey')
  return { geographyId: v.geographyId, answers }
}

export const saveNexusSurvey = createServerFn({ method: 'POST' })
  .validator(validateSurvey)
  .handler(async ({ data }) => {
    const { db } = await import('../../db')
    const scores = surveyScore(data.answers)
    await db.insert(nexusSurveys).values({
      id: `survey-${crypto.randomUUID()}`,
      geographyId: data.geographyId,
      answers: data.answers,
      scores: scores as unknown as Record<string, number | null> & { triggers?: string[] },
      createdAt: new Date().toISOString(),
    })
    return { saved: true, scores }
  })

export const loadNexusSurvey = createServerFn({ method: 'POST' })
  .validator(validateMemory)
  .handler(async ({ data }) => {
    const { db } = await import('../../db')
    const rows = await db
      .select({ answers: nexusSurveys.answers, scores: nexusSurveys.scores, createdAt: nexusSurveys.createdAt })
      .from(nexusSurveys)
      .where(eq(nexusSurveys.geographyId, data.geographyId))
      .orderBy(desc(nexusSurveys.createdAt))
      .limit(1)
    const row = rows[0]
    if (!row) return null
    return { answers: row.answers, scores: row.scores as unknown as SurveyScores, createdAt: row.createdAt }
  })

const referenceCache = new Map<string, { at: number; reference: ReferenceMap; districts: number }>()
const parent = sql<string>`${districts.geography}->>'cityId'`

function validateCityId(input: unknown): string {
  if (typeof input !== 'string' || !CITY_RE.test(input)) throw new Error('Invalid city')
  return input
}

export const loadCityReference = createServerFn({ method: 'POST' })
  .validator(validateCityId)
  .handler(async ({ data }) => {
    const cached = referenceCache.get(data)
    if (cached && Date.now() - cached.at < 10 * 60 * 1000) {
      return { reference: cached.reference, districts: cached.districts, cached: true }
    }
    const { db } = await import('../../db')
    const rows = await db
      .select({ metrics: sql<Record<string, [number, number]> | null>`${districts.geography}->'metrics'` })
      .from(districts)
      .where(eq(parent, data))
      .limit(1500)
    const reference = cityReferenceFromMetrics(
      rows.map((row) => ({ metrics: row.metrics ?? undefined })),
      'توزیع شهری اطلس',
    )
    const entry = { at: Date.now(), reference, districts: rows.length }
    referenceCache.set(data, entry)
    return { reference, districts: rows.length, cached: false }
  })

interface NarrativeInput {
  city: string
  area: string
  context: string
}

function validateNarrative(input: unknown): NarrativeInput {
  if (!input || typeof input !== 'object') throw new Error('Invalid input')
  const v = input as Record<string, unknown>
  const city = str(v.city, 90)
  const area = str(v.area, 90)
  const context = str(v.context, 8000)
  if (!city || !area || !context) throw new Error('Incomplete narrative request')
  return { city, area, context }
}

interface NeighborhoodInterventionInput {
  districtId: number
  districtName: string
  cityName: string
  title: string
  problem: string
  category: string
  population: number | null
  totalPlaces: number
  missingCount: number
}

function validateNeighborhoodIntervention(input: unknown): NeighborhoodInterventionInput {
  if (!input || typeof input !== 'object') throw new Error('Invalid input')
  const v = input as Record<string, unknown>
  const districtId = typeof v.districtId === 'number' && Number.isSafeInteger(v.districtId) && v.districtId > 0 ? v.districtId : 0
  if (!districtId) throw new Error('Invalid district')
  const districtName = typeof v.districtName === 'string' ? v.districtName.slice(0, 120) : ''
  const cityName = typeof v.cityName === 'string' ? v.cityName.slice(0, 120) : ''
  const title = typeof v.title === 'string' ? v.title.slice(0, 200) : ''
  const problem = typeof v.problem === 'string' ? v.problem.slice(0, 2000) : ''
  const category = typeof v.category === 'string' ? v.category.slice(0, 80) : ''
  const population = typeof v.population === 'number' && Number.isFinite(v.population) ? v.population : null
  const totalPlaces = typeof v.totalPlaces === 'number' && Number.isFinite(v.totalPlaces) ? v.totalPlaces : 0
  const missingCount = typeof v.missingCount === 'number' && Number.isFinite(v.missingCount) ? v.missingCount : 0
  if (!title || !problem) throw new Error('Incomplete intervention')
  return { districtId, districtName, cityName, title, problem, category, population, totalPlaces, missingCount }
}

export const createNeighborhoodIntervention = createServerFn({ method: 'POST' })
  .validator(validateNeighborhoodIntervention)
  .handler(async ({ data }) => {
    const { db } = await import('../../db')
    const location = data.districtName ? `${data.districtName}، ${data.cityName}` : String(data.districtId)
    const id = `ivt-${crypto.randomUUID()}`
    const population = data.population
    const affected = population ?? null
    const service = data.category
    const targetDate = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    await db.insert(nexusInterventions).values({
      id,
      title: data.title,
      problem: data.problem,
      bottleneckId: `nh-${data.districtId}-${service}`,
      capitalId: 'human',
      location,
      targetGroup: 'ساکنان محله، به‌ویژه گروه‌های آسیب‌پذیر',
      affectedPopulation: affected,
      causalHypothesis: `کمبود خدمت «${service}» در محلهٔ ${data.districtName} می‌تواند دسترسی ساکنان را کاهش دهد و به شکاف‌های اجتماعی دامن بزند.`,
      theoryOfChange: `اگر خدمت «${service}» به‌صورت محلی فراهم شود، دسترسی ساکنان بهبود می‌یابد و پیامدهای اجتماعی مثبت افزایش می‌یابد.`,
      mechanism: `شناسایی مکان مناسب، تأمین منابع، و ارائهٔ خدمت «${service}» با مشارکت محلی.`,
      responsible: 'شورای محله و شهرداری',
      partners: ['شورای محله', 'شهرداری', 'مرکز سلامت'],
      authority: [],
      financialSource: 'بودجهٔ شهرداری و مشارکت خیریه',
      humanResources: 'داوطلبان محلی و کارشناسان شهرداری',
      legalNeeds: 'مجوز شهرداری برای استقرار خدمت',
      capitalCost: null,
      maintenanceCost: null,
      durationMonths: 6,
      dependencies: [],
      baseline: `شمار ثبت‌شدهٔ «${service}» در اطلس: ${data.missingCount} (از ${data.totalPlaces} نقطهٔ خدمت).`,
      outputIndicator: `تعداد نقاط «${service}» در محله`,
      outcomeIndicator: 'رضایت ساکنان و دسترسی به خدمت',
      impactIndicator: 'کاهش شکاف دسترسی در محله',
      targetDate,
      risks: ['کمبود بودجه', 'مقاومت محلی', 'تأخیر در مجوز'],
      sideEffects: ['افزایش ترافیک محلی', 'نیاز به نگهداری'],
      stopRule: 'در صورت عدم بهبود شاخص دسترسی پس از ۶ ماه، توقف و بازنگری.',
      successCriteria: 'افزایش دسترسی به خدمت و رضایت ساکنان بالای ۷۰٪.',
      scaleRule: 'در صورت موفقیت، گسترش به محله‌های مشابه.',
      adjustRule: 'تنظیم بر اساس بازخورد ساکنان و دادهٔ اطلس.',
      endRule: 'پس از پایداری خدمت و انتقال به مدیریت محلی.',
      lesson: '',
      status: 'پیشنهادی',
      effects: {},
    })
    return { saved: true, id, location }
  })

export const enrichNexusNarrative = createServerFn({ method: 'POST' })
  .validator(validateNarrative)
  .handler(async ({ data }) => {
    const env = process.env as unknown as Record<string, string | undefined>
    const config = loadLLMConfig(env)
    if (!hasLLM(config, env)) {
      return {
        ok: false,
        configured: false,
        text: '',
        error: 'مدل زبانی پیکربندی نشده است. متغیرهای LLM_PROVIDER، LLM_MODEL، LLM_BASE_URL و LLM_API_KEY را تنظیم کنید.',
      }
    }
    const response = await callLLM(config, env, [
      {
        role: 'system',
        content:
          'تو تحلیل‌گر شهری فارسی‌زبان هستی. فقط از داده‌های داده‌شده استفاده کن، عدد جدید نساز و اگر داده کافی نیست صریح بگو. پاسخ کوتاه و ساخت‌یافته بده.',
      },
      {
        role: 'user',
        content: `شهر: ${data.city}\nمحله: ${data.area}\nداده‌های تحلیل NEXUS:\n${data.context}\n\nخلاصهٔ مدیریتی، دو فرضیهٔ علّی کلیدی، یک مداخلهٔ پیشنهادی و یک محدودیت را به فارسی بنویس.`,
      },
    ])
    return response.ok
      ? { ok: true, configured: true, text: response.text, error: '' }
      : { ok: false, configured: true, text: '', error: response.error ?? 'خطای مدل زبانی' }
  })
