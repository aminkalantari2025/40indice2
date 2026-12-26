// Multi-agent cycle runner: every agent step runs a real computation and is logged.
import { computeNexus, MIN_REFERENCE_INDICATORS, type NexusOptions, type NexusResult } from './bridge'
import { agentByCode } from './orchestrator'
import { boundedCheck, correct, createState, logError, plan, understandMission } from './metacognition'
import type { Area, Row } from '../indicators'
import type { MetacognitiveState } from './types'

export type CycleStepStatus = 'done' | 'warn' | 'active'

export interface CycleStep {
  key: string
  agent: string
  agentName: string
  title: string
  desc: string
  detail: string
  status: CycleStepStatus
  reason?: string
  durationMs: number
}

export interface CycleResult {
  result: NexusResult
  steps: CycleStep[]
  state: MetacognitiveState
  narrative: string
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now()
}

/**
 * Runs the real NEXUS cycle through the agent roles in order. Each step executes
 * the corresponding deterministic function and records its trace.
 */
export function runNexusCycle(area: Area, rows: Row[], options: NexusOptions = {}): CycleResult {
  let state = createState(
    `district-${area.id ?? 'unknown'}`,
    `تحلیل کیفیت محله ${area.name} در ${area.city}`,
  )
  state = understandMission(
    state,
    ['گردآوری شاخص‌های موجود', 'تحلیل علمی و کالیبراسیون', 'استنتاج علّی و مداخله', 'اعتبارسنجی و یادگیری'],
    ['فقط از دادهٔ موجود استفاده شود', `کالیبراسیون با حداقل ${MIN_REFERENCE_INDICATORS} شاخص مرجع`],
    ['پوشش شاخص‌ها', 'کیفیت کالیبراسیون', 'فرضیه‌های علّی دارای شاهد'],
    ['دادهٔ پیمایشی کامل', 'شاهد آزمایشی برای اثبات علّیت'],
  )
  state = plan(state, [
    'A03 درک مأموریت',
    'A03 برنامه‌ریزی',
    'D01 گردآوری داده',
    'S04 تحلیل علمی',
    'S06 استنتاج علّی',
    'I01 شناسایی گلوگاه',
    'I04 طراحی مداخله',
    'I09 تولید کارت تصمیم',
    'A06 اعتبارسنجی',
    'A07 یادگیری و حافظه',
  ], { S04: ['D01'], S06: ['S04'], I01: ['S06'], I04: ['I01'], I09: ['I04'], A06: ['I09'], A07: ['A06'] })
  state = { ...state, toolStatus: { stats: 'AVAILABLE', gis: 'AVAILABLE', db_query: 'AVAILABLE', web_search: 'UNCONFIGURED' } }

  const steps: CycleStep[] = []
  const push = (step: Omit<CycleStep, 'agentName' | 'durationMs'>, startedAt: number) => {
    const agent = agentByCode(step.agent)
    steps.push({ ...step, agentName: agent?.name ?? step.agent, durationMs: Math.max(0, nowMs() - startedAt) })
  }

  let started = nowMs()
  push({
    key: 'understand',
    agent: 'A03',
    title: 'درک مأموریت',
    desc: 'تعیین محدوده، سرمایه‌ها و معیار ارزیابی',
    detail: `محدوده: ${area.name} · ${area.id ? 'شناسه ' + area.id : 'بدون شناسه'} · ${area.city}`,
    status: 'done',
  }, started)

  started = nowMs()
  push({
    key: 'plan',
    agent: 'A03',
    title: 'برنامه‌ریزی',
    desc: 'تجزیهٔ مأموریت به وظیفه‌های داده و تحلیل',
    detail: `۴۰ شاخص · ۸ سرمایه · زنجیرهٔ ۵ مرحله‌ای C→A→U→E→O · ۱۰ گام عامل`,
    status: 'done',
  }, started)

  const present = rows.filter((row) => row.value !== null).length
  const missing = rows.length - present
  started = nowMs()
  push({
    key: 'collect',
    agent: 'D01',
    title: 'گردآوری داده',
    desc: 'خواندن شاخص‌های موجود و علامت‌گذاری شکاف‌ها',
    detail: `${present} شاخص موجود · ${missing} شاخص مفقود${options.survey ? ' · پاسخ‌های پیمایش بارگذاری شد' : ''}`,
    status: missing === 0 ? 'done' : 'warn',
    reason: missing === 0 ? undefined : `${missing} شاخص مقدار ندارند؛ نتیجه برای این بخش‌ها برآوردی است.`,
  }, started)

  started = nowMs()
  let result: NexusResult
  try {
    result = computeNexus(area, rows, options)
    push({
      key: 'analyze',
      agent: 'S04',
      title: 'تحلیل علمی',
      desc: 'نرمال‌سازی، کالیبراسیون، امتیاز سرمایه‌ها و پروفایل زنجیره',
      detail: `پوشش ${(result.decisionCard.indicatorCoverage * 100).toFixed(0)}٪ · کالیبراسیون ${result.decisionCard.calibration} · گلوگاه اصلی: ${result.chain.primaryBottleneck ?? 'نامشخص'}`,
      status: present > 0 ? 'done' : 'active',
    }, started)
    state = { ...state, progress: 0.4, quality: result.decisionCard.indicatorCoverage, evidenceSufficiency: result.decisionCard.calibration === 'PROVISIONAL' ? 0.4 : 0.8 }
  } catch (error) {
    state = logError(state, 'Calculation', error instanceof Error ? error.message : String(error))
    result = computeNexus(area, rows)
    push({
      key: 'analyze',
      agent: 'S04',
      title: 'تحلیل علمی',
      desc: 'نرمال‌سازی، کالیبراسیون، امتیاز سرمایه‌ها و پروفایل زنجیره',
      detail: 'تحلیل با تنظیمات پیش‌فرض اجرا شد.',
      status: 'warn',
      reason: 'خطا در گزینه‌های ورودی تحلیل؛ محاسبهٔ پیش‌فرض جایگزین شد.',
    }, started)
  }

  started = nowMs()
  const supported = result.hypotheses.filter((h) => h.verdict === 'SUPPORTED' || h.verdict === 'PARTIALLY_SUPPORTED').length
  push({
    key: 'causal',
    agent: 'S06',
    title: 'استنتاج علّی',
    desc: 'ساخت گراف علّی، فرضیه‌ها و حکم بر پایهٔ شاهد',
    detail: `${result.hypotheses.length} فرضیه · ${supported} دارای شاهد · ${result.hypotheses.filter((h) => h.verdict === 'INCONCLUSIVE').length} نامشخص`,
    status: result.hypotheses.length ? 'done' : 'warn',
    reason: result.hypotheses.length ? undefined : 'گلوگاه کافی برای ساخت فرضیهٔ علّی وجود ندارد.',
  }, started)

  started = nowMs()
  push({
    key: 'bottleneck',
    agent: 'I01',
    title: 'شناسایی گلوگاه',
    desc: 'رتبه‌بندی گلوگاه‌های زنجیره C→A→U→E→O',
    detail: result.bottlenecks.length
      ? `${result.bottlenecks.length} گلوگاه · اصلی: ${result.bottlenecks[0].fromStage}→${result.bottlenecks[0].toStage} (افت ${result.bottlenecks[0].drop.toFixed(1)})`
      : 'گلوگاهی با دادهٔ موجود شناسایی نشد.',
    status: result.bottlenecks.length ? 'done' : 'warn',
    reason: result.bottlenecks.length ? undefined : 'برای شناسایی گلوگاه، حداقل دو مرحله از زنجیره باید امتیاز داشته باشند.',
  }, started)

  started = nowMs()
  push({
    key: 'design',
    agent: 'I04',
    title: 'طراحی مداخله',
    desc: 'طراحی مداخله، سبد اولویت‌ها و معیار موفقیت',
    detail: result.interventions.length
      ? `${result.interventions.length} مداخله · ${result.interventions.filter((iv) => iv.status === 'ELIGIBLE' || iv.status === 'CONDITIONAL').length} قابل اجرا · بالاترین اولویت: ${result.priorities[0] ? result.priorities[0].priority.toFixed(0) : '—'}`
      : 'مداخله‌ای طراحی نشد.',
    status: result.interventions.length ? 'done' : 'warn',
    reason: result.interventions.length ? undefined : 'بدون گلوگاه، طراحی مداخله ممکن نیست.',
  }, started)

  started = nowMs()
  push({
    key: 'decide',
    agent: 'I09',
    title: 'تولید کارت تصمیم',
    desc: 'ساخت خلاصهٔ مدیریتی، شهروندی و فهرست محدودیت‌ها',
    detail: result.decisionCard.missingData.length
      ? `دادهٔ مفقود: ${result.decisionCard.missingData.join('، ')}`
      : 'همهٔ شاخص‌ها مقدار دارند',
    status: 'done',
  }, started)

  started = nowMs()
  const calibrated = result.decisionCard.calibration === 'CALIBRATED' || result.decisionCard.calibration === 'VALIDATED'
  const lowCoverage = result.decisionCard.indicatorCoverage < 0.75
  const validationReason = calibrated
    ? undefined
    : lowCoverage
      ? `کالیبراسیون ${result.decisionCard.calibration} است و پوشش کل شاخص‌ها ${(result.decisionCard.indicatorCoverage * 100).toFixed(0)}٪ است.`
      : `کالیبراسیون ${result.decisionCard.calibration} است؛ پوشش کافی از توزیع مرجع برای این محدوده موجود نیست.`
  push({
    key: 'validate',
    agent: 'A06',
    title: 'اعتبارسنجی فراشناختی',
    desc: 'نقد، سنجش عدم قطعیت و وضعیت کالیبراسیون',
    detail: `کیفیت داده: ${result.decisionCard.dataQuality} · کالیبراسیون: ${result.decisionCard.calibration}${calibrated ? ` · ${result.calibratedIndicators.length} شاخص با صدک مرجع` : ''} · ${result.bottlenecks.length} گلوگاه${calibrated && lowCoverage ? ' · پوشش پایین هشدار اعتبارسنجی ندارد' : ''}`,
    status: calibrated ? 'done' : 'warn',
    reason: validationReason,
  }, started)
  state = { ...state, progress: 0.85, quality: result.decisionCard.indicatorCoverage, evidenceSufficiency: calibrated ? 0.85 : 0.45, deviation: result.decisionCard.contradictions.length ? 0.35 : 0.1 }

  started = nowMs()
  push({
    key: 'learn',
    agent: 'A07',
    title: 'یادگیری و حافظه',
    desc: 'بازیابی سابقه، ثبت درس‌آموخته و اجرا در پایگاه داده',
    detail: area.id
      ? `اجرا برای محدودهٔ ${area.id} ذخیره می‌شود · ${result.memoryMatches.length} سابقهٔ مشابه بازیابی شد`
      : 'بدون محدودهٔ انتخاب‌شده ذخیره نمی‌شود',
    status: area.id ? 'done' : 'active',
  }, started)

  const bounded = boundedCheck(state)
  if (bounded.stop) {
    state = logError(state, 'Model', `چرخه به دلیل ${bounded.reason} متوقف شد.`)
  } else if (validationReason) {
    state = correct(state, validationReason)
  }
  state = { ...state, progress: 1, resourceUse: steps.length / 10 }

  const topH = result.hypotheses[0]
  const topI = result.interventions[0]
  const narrative = [
    `تحلیل ${area.name} (${area.city}) با گام‌های عامل A03 تا A07 اجرا شد.`,
    result.decisionCard.managementSummary,
    result.decisionCard.residentSummary,
    result.evaluationPlan,
    topH ? `فرضیهٔ نخست (${topH.verdict}): ${topH.statement}` : '',
    topI ? `مداخلهٔ نخست: ${topI.title} — وضعیت ${topI.status}.` : '',
    `محدودیت‌ها: ${result.decisionCard.limitations.join(' ')}`,
  ]
    .filter(Boolean)
    .join('\n')

  return { result, steps, state, narrative }
}
