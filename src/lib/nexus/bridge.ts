import {
  normalizeIndicator,
  capitalScore,
  axisScores,
  chainProfile,
  detectBottlenecks,
  generateDecisionCard,
} from './scientific'
import { CAPITALS } from './config'
import { ARA, araFor, araPercentile } from '../ara'
import { percentileFromValues, type ReferenceMap } from './calibration'
import { buildCausalGraph, buildHypotheses, capitalLabelFa, type CausalGraph } from './causal'
import {
  buildPortfolio,
  designInterventions,
  evaluateInterventions,
  evaluationPlanText,
  type InterventionEvaluation,
  type PriorRunSnapshot,
} from './intervention'
import {
  buildLesson,
  memoryQueryText,
  rankLessons,
  type LearningRecord,
  type LessonInput,
  type MemoryMatch,
} from './memory'
import type {
  Bottleneck, CapitalId, CalibrationStatus, Hypothesis, Intervention, PriorityScore, SurveyScores,
} from './types'
import type { Area, Row } from '../indicators'

export const MIN_REFERENCE_INDICATORS = 3

export interface NexusOptions {
  survey?: SurveyScores | null
  reference?: ReferenceMap | null
  memory?: LearningRecord[]
  priorRun?: PriorRunSnapshot | null
}

export interface NexusResult {
  normalizedValues: Record<string, number | null>
  capitals: Record<CapitalId, number | null>
  capitalScores: ReturnType<typeof capitalScore>[]
  axes: ReturnType<typeof axisScores>
  chain: ReturnType<typeof chainProfile>
  bottlenecks: Bottleneck[]
  missingData: string[]
  calibratedIndicators: string[]
  calibrationSources: { ara: string[]; city: string[] }
  causalGraph: CausalGraph
  hypotheses: Hypothesis[]
  interventions: Intervention[]
  priorities: PriorityScore[]
  evaluations: InterventionEvaluation[]
  memoryMatches: MemoryMatch[]
  survey: SurveyScores | null
  evaluationPlan: string
  learningNotebook: string
  lesson: LessonInput | null
  decisionCard: ReturnType<typeof generateDecisionCard>
}

const STAGE_BY_ROLE_PREFIX: Record<string, 'C' | 'A' | 'U' | 'E' | 'O'> = {
  'ظرفیت': 'C',
  'دسترسی': 'A',
  'استفاده': 'U',
  'تجربه': 'E',
  'پیامد': 'O',
}

function stageOf(role: string): 'C' | 'A' | 'U' | 'E' | 'O' | null {
  const first = role.split(' ')[0]
  return STAGE_BY_ROLE_PREFIX[first] ?? null
}

function completeSurvey(survey: SurveyScores | null | undefined): boolean {
  if (!survey) return false
  return [survey.capacity, survey.access, survey.use, survey.experience, survey.outcome].every(
    (value) => typeof value === 'number' && Number.isFinite(value),
  )
}

export function computeNexus(area: Area, rows: Row[], options: NexusOptions = {}): NexusResult {
  const ara = araFor(area)
  const reference = options.reference ?? null
  const survey = options.survey ?? null
  const normalizedValues: Record<string, number | null> = {}
  const calibratedIndicators: string[] = []
  const calibrationSources: { ara: string[]; city: string[] } = { ara: [], city: [] }

  for (const row of rows) {
    if (row.value === null) {
      normalizedValues[row.code] = null
      continue
    }
    // 1) Tehran neighborhoods matched to ARA: percentile from the ARA Tehran reference.
    const araScore = ara && ARA.reference[row.code] ? araPercentile(row.code, row.value) : null
    if (araScore !== null) {
      normalizedValues[row.code] = araScore
      calibratedIndicators.push(row.code)
      calibrationSources.ara.push(row.code)
      continue
    }
    // 2) Other cities (and Tehran codes outside the ARA reference): city district distribution.
    const cityRef = reference?.[row.code]
    const cityScore = cityRef ? percentileFromValues(cityRef.values, row.value, cityRef.lowerIsBetter) : null
    if (cityScore !== null) {
      normalizedValues[row.code] = cityScore
      calibratedIndicators.push(row.code)
      calibrationSources.city.push(row.code)
      continue
    }
    // 3) Fallback: fixed 0-100 min-max normalization.
    normalizedValues[row.code] = normalizeIndicator(row.code, row.value, 0, 100)
  }

  const capitalScores = CAPITALS.map((c) => capitalScore(normalizedValues, c.id))
  const capitals = Object.fromEntries(capitalScores.map((cs) => [cs.capital, cs.score])) as Record<CapitalId, number | null>

  const axes = axisScores(normalizedValues)

  const buckets: Record<'C' | 'A' | 'U' | 'E' | 'O', number[]> = { C: [], A: [], U: [], E: [], O: [] }
  for (const row of rows) {
    const v = normalizedValues[row.code]
    if (v === null) continue
    const stage = stageOf(row.role ?? '')
    if (stage) buckets[stage].push(v)
  }
  const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null)
  // Survey scores (15 items) take precedence for C/A/U/E/O when a layer is answered.
  const C = survey?.capacity ?? avg(buckets.C)
  const A = survey?.access ?? avg(buckets.A)
  const U = survey?.use ?? avg(buckets.U)
  const E = survey?.experience ?? avg(buckets.E)
  const O = survey?.outcome ?? avg(buckets.O)
  const chain = chainProfile(C, A, U, E, O)

  const missingData = rows.filter((r) => r.value === null).map((r) => r.code)
  const coverage = rows.length ? (rows.length - missingData.length) / rows.length : 0
  const dataQuality = coverage >= 0.75 ? 'good' : coverage >= 0.5 ? 'moderate' : 'low'
  const surveyComplete = completeSurvey(survey)
  const calibration: CalibrationStatus =
    calibratedIndicators.length >= MIN_REFERENCE_INDICATORS
      ? surveyComplete
        ? 'VALIDATED'
        : 'CALIBRATED'
      : 'PROVISIONAL'
  const calibrated = calibration !== 'PROVISIONAL'

  const population = area.geography?.population ?? null
  const independentSources = (ara ? 1 : 0) + (reference && calibrationSources.city.length ? 1 : 0) + (area.geography?.source ? 1 : 0) + (surveyComplete ? 1 : 0)
  const allBottlenecks: Bottleneck[] = []
  for (const cs of capitalScores) {
    if (cs.validIndicators === 0) continue
    const bs = detectBottlenecks(chain, cs.capital, {
      location: area.name,
      group: 'all',
      time: '2025',
    }, {
      affectedPopulation: population,
      dataQuality: cs.status,
      independentSources,
      uncertainty: calibration === 'VALIDATED' ? 0.15 : calibrated ? 0.25 : 0.35,
    })
    allBottlenecks.push(...bs)
  }
  allBottlenecks.sort((a, b) => b.drop - a.drop)

  const memoryQuery = memoryQueryText({
    city: area.city,
    name: area.name,
    capital: allBottlenecks[0] ? capitalLabelFa(allBottlenecks[0].capital) : undefined,
    transition: chain.primaryBottleneck ?? undefined,
    triggers: survey?.triggers,
  })
  const memoryMatches = options.memory ? rankLessons(memoryQuery, options.memory, 5) : []

  const hypotheses = buildHypotheses({
    area,
    chain,
    bottlenecks: allBottlenecks,
    rows,
    normalizedValues,
    survey,
    dataQuality,
    calibration,
    memory: memoryMatches,
  })

  const interventions = designInterventions({
    area,
    chain,
    bottlenecks: allBottlenecks,
    hypotheses,
    capitals,
    rows,
    survey,
  })
  const priorities = buildPortfolio(interventions, allBottlenecks, chain, coverage)
  const axisRecord = { K: axes.K, Q: axes.Q, T: axes.T, R: axes.R }
  const evaluations = evaluateInterventions(interventions, axisRecord, options.priorRun, chain)
  const causalGraph = buildCausalGraph(chain, allBottlenecks, hypotheses)
  const evaluationPlan = evaluationPlanText(evaluations, chain)

  const topHypothesis = [...hypotheses].sort((a, b) => {
    const rank = (v: string) => (v === 'SUPPORTED' ? 0 : v === 'PARTIALLY_SUPPORTED' ? 1 : v === 'INCONCLUSIVE' ? 2 : 3)
    return rank(a.verdict) - rank(b.verdict)
  })[0]
  const topIntervention = priorities[0]
    ? interventions.find((iv) => iv.id === priorities[0].interventionId)
    : interventions[0]
  const learningNotebook = options.memory
    ? memoryMatches.length
      ? `حافظهٔ یادگیری: ${memoryMatches.length} مورد مشابه بازیابی شد. قوی‌ترین سابقه (${(memoryMatches[0].score * 100).toFixed(0)}٪): ${memoryMatches[0].record.lesson}`
      : 'حافظهٔ یادگیری: سابقهٔ مشابهی ثبت نشده است؛ این اجرا به‌عنوان نخستین درس ذخیره می‌شود.'
    : 'حافظهٔ یادگیری بارگذاری نشده است؛ این اجرا به‌عنوان درس جدید ذخیره می‌شود.'

  const lesson = area.id
    ? buildLesson({
        geographyId: String(area.id),
        area: { city: area.city, name: area.name, id: area.id },
        calibration,
        dataQuality,
        coverage,
        chain,
        bottleneck: allBottlenecks[0] ?? null,
        hypothesis: topHypothesis ? { statement: topHypothesis.statement, verdict: topHypothesis.verdict } : undefined,
        intervention: topIntervention
          ? { title: topIntervention.title, status: topIntervention.status, successCriteria: topIntervention.successCriteria }
          : undefined,
        region: { population: area.geography?.population ?? null, area: area.geography?.area ?? null },
      })
    : null

  const contradictions = hypotheses
    .filter((h) => h.supporting.length > 0 && h.opposing.length > 0)
    .map((h) => `${h.statement} — شاهد موافق و مخالف هم‌زمان وجود دارد.`)

  const limitations: string[] = [
    calibrationSources.ara.length || calibrationSources.city.length
      ? `امتیاز ${calibrationSources.ara.length} شاخص با صدک مرجع آرا و ${calibrationSources.city.length} شاخص با توزیع محدوده‌های هم‌شهر تعدیل شد.`
      : 'نرمال‌سازی و کران‌ها موقت (PROVISIONAL) هستند؛ پوشش مرجع کالیبراسیون کافی نیست.',
    surveyComplete
      ? 'امتیاز پیمایش ۱۵ گویه برای لایه‌های C/A/U/E/O به کار رفت؛ خوداظهاری ساکنان است و نمونهٔ معرف نیست.'
      : 'دادهٔ پیمایش ۱۵ گویه کامل نیست؛ C/A/U/E/O از شاخص‌های موجود برآورد شده است.',
    'فرضیه‌های علّی و مداخله‌ها از قواعد تعیین‌گرا و شاهد مشاهده‌ای ساخته شده‌اند؛ شاهد آزمایشی (کارآزمایی) وجود ندارد.',
    `مرجع شهری از ${reference ? Object.keys(reference).length : 0} شاخص با دست‌کم ۵ محدوده در شهر ساخته شده است.`,
  ]
  if (options.memory && options.memory.length) {
    limitations.push(`حافظهٔ یادگیری شامل ${options.memory.length} درس ثبت‌شده است؛ شباهت با بردار واژگانی ساده محاسبه می‌شود.`)
  }

  const managementSummary = [
    `شاخص‌های محاسبه‌شده: ${rows.length - missingData.length}/${rows.length}.`,
    `گلوگاه اصلی: ${chain.primaryBottleneck ?? 'نامشخص'}.`,
    topHypothesis ? `فرضیهٔ کلیدی (${topHypothesis.verdict}): ${topHypothesis.statement}` : '',
    topIntervention ? `مداخلهٔ پیشنهادی: ${topIntervention.title} (${topIntervention.status}).` : '',
  ]
    .filter(Boolean)
    .join(' ')
  const residentSummary = [
    `وضعیت کلی محله بر اساس شاخص‌های موجود: ${axes.Q !== null ? axes.Q.toFixed(0) : '—'} (Q).`,
    topIntervention ? `اقدام پیشنهادی برای محله: ${topIntervention.title}.` : '',
    surveyComplete ? 'در این تحلیل پاسخ‌های پیمایش ساکنان هم لحاظ شده است.' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const decisionCard = generateDecisionCard({
    axes,
    capitals,
    chain,
    equity: [],
    bottlenecks: allBottlenecks,
    hypotheses,
    interventions,
    priorities,
    indicatorCoverage: coverage,
    dataQuality,
    sources: [
      ...(area.geography?.source ? [area.geography.source] : []),
      ...(ara ? ['بستهٔ دادهٔ آرا (تهران)'] : []),
      ...(reference && calibrationSources.city.length ? ['توزیع شهری محدوده‌های اطلس'] : []),
      ...(surveyComplete ? ['پیمایش ۱۵ گویهٔ محله'] : []),
    ],
    uncertainty: calibrated
      ? `${calibration} — ${calibratedIndicators.length} indicator scores use ${calibrationSources.ara.length ? 'ARA Tehran reference percentiles' : 'city district reference percentiles'}${surveyComplete ? '; survey evidence included' : ''}`
      : 'PROVISIONAL — bounds and normalization are provisional',
    contradictions,
    missingData,
    calibration,
    protection: { SI: null, GI: null, IRI: null },
    limitations,
    managementSummary,
    residentSummary,
  })

  return {
    normalizedValues,
    capitals,
    capitalScores,
    axes,
    chain,
    bottlenecks: allBottlenecks,
    missingData,
    calibratedIndicators,
    calibrationSources,
    causalGraph,
    hypotheses,
    interventions,
    priorities,
    evaluations,
    memoryMatches,
    survey,
    evaluationPlan,
    learningNotebook,
    lesson,
    decisionCard,
  }
}

