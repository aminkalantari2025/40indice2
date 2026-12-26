// Intervention design, prioritization and evaluation for NEXUS.
import { CAPITALS, INDICATOR_BY_CODE, NEGATIVE_INDICATORS } from './config'
import { priorityScore, safeguardStatus } from './scientific'
import { capitalLabelFa } from './causal'
import type { Area, Row } from '../indicators'
import type {
  Bottleneck, CapitalId, ChainProfile, DecisionVerdict, Hypothesis, Intervention, PriorityScore, SurveyScores,
} from './types'

export interface InterventionEvaluation {
  interventionId: string
  title: string
  baselineValue: number | null
  currentValue: number | null
  targetValue: number | null
  change: number | null
  verdict: DecisionVerdict
  criteriaMet: boolean
  notes: string[]
}

interface Template {
  title: string
  problem: string
  mechanism: string
  theoryOfChange: string
  responsible: string
  partners: string[]
  authority: string[]
  financialSource: string
  humanResources: string
  legalNeeds: string
  targetGroup: string
  output: string
  outcome: string
  impact: string
  risks: string[]
  sideEffects: string[]
  dependencies: string[]
  effects: Partial<Record<CapitalId, 'positive' | 'negative' | 'neutral' | 'unknown'>>
}

const NEUTRAL_EFFECTS: Record<CapitalId, 'positive' | 'negative' | 'neutral' | 'unknown'> = {
  human: 'neutral',
  social: 'neutral',
  economic: 'neutral',
  physical: 'neutral',
  natural: 'neutral',
  cultural: 'neutral',
  governance: 'neutral',
  connectivity: 'neutral',
}

const TEMPLATES: Record<CapitalId, Template> = {
  human: {
    title: 'مهارت‌آموزی و اشتغال پایدار محلی',
    problem: 'شکاف میان ظرفیت انسانی و تبدیل آن به اشتغال و کیفیت زندگی',
    mechanism: 'دوره‌های کوتاه مهارت، پیوند با کارفرمایان محلی و مشاورهٔ شغلی',
    theoryOfChange: 'اگر ساکنان مهارت قابل عرضه بیاموزند و به فرصت‌های شغلی دسترسی پیدا کنند، پیامد اشتغال پایدار بهتر می‌شود.',
    responsible: 'شهرداری منطقه و مرکز فنی‌وحرفه‌ای',
    partners: ['دفتر تسهیلگری محله', 'شرکت‌های کوچک محلی'],
    authority: ['شهرداری', 'ادارهٔ آموزش فنی‌وحرفه‌ای'],
    financialSource: 'بودجهٔ آموزش شهرداری و مشارکت کارفرمایان',
    humanResources: 'تسهیلگر محله و مربی مهارت',
    legalNeeds: 'توافق‌نامهٔ همکاری با مرکز آموزش',
    targetGroup: 'جوانان بیکار و جویای کار محله',
    output: 'تعداد دوره‌های برگزارشده و شرکت‌کنندگان',
    outcome: 'سهم اشتغال پایدار و نسبت اشتغال',
    impact: 'بهبود پیامد کیفیت زندگی و کاهش بیکاری',
    risks: ['استقبال کم', 'نبود شغل پس از آموزش'],
    sideEffects: ['افزایش بار ترافیکی در ساعت کلاس‌ها'],
    dependencies: ['همکاری مرکز آموزش', 'دادهٔ بازار کار محلی'],
    effects: { human: 'positive', social: 'positive', economic: 'positive', governance: 'neutral' },
  },
  social: {
    title: 'فضای گفت‌وگو و شبکهٔ همکاری محله',
    problem: 'ضعف اعتماد، تعلق و همکاری جمعی در زنجیرهٔ ظرفیت تا استفاده',
    mechanism: 'راه‌اندازی نشست‌های منظم محله، صندوق کوچک مشارکتی و تسهیل اقدام جمعی',
    theoryOfChange: 'اگر ساکنان در تصمیم و اقدام محلی مشارکت کنند، سرمایهٔ اجتماعی به استفاده و تجربهٔ بهتر تبدیل می‌شود.',
    responsible: 'دفتر تسهیلگری محله و شورای محله',
    partners: ['مسجد و پایگاه محله', 'سازمان‌های مردم‌نهاد'],
    authority: ['شهرداری', 'شورای شهر'],
    financialSource: 'بودجهٔ فرهنگی–اجتماعی شهرداری',
    humanResources: 'تسهیلگر محلی و داوطلبان',
    legalNeeds: 'مجوز فعالیت اجتماعی',
    targetGroup: 'ساکنان و گروه‌های محلی',
    output: 'تعداد نشست‌ها و اقدام‌های جمعی',
    outcome: 'امتیاز اعتماد، تعلق و شبکهٔ همکاری',
    impact: 'افزایش اقدام جمعی و حل مسئلهٔ محلی',
    risks: ['مشارکت محدود', 'غلبهٔ گروه‌های خاص'],
    sideEffects: ['افزایش موقت هزینهٔ نگهداری فضا'],
    dependencies: ['فضای عمومی مناسب', 'همکاری شورای محله'],
    effects: { social: 'positive', cultural: 'positive', governance: 'positive' },
  },
  economic: {
    title: 'حمایت از کسب‌وکار خرد و استطاعت مسکن',
    problem: 'ضعف فرصت اقتصادی محلی و فشار هزینهٔ مسکن',
    mechanism: 'تسهیل مجوز و فضای کسب‌وکار خرد، مشاورهٔ مالی و پیگیری سیاست اجاره',
    theoryOfChange: 'اگر کسب‌وکار خرد محلی تقویت شود و فشار مسکن کاهش یابد، درآمد و قدرت اقتصادی households بهبود می‌یابد.',
    responsible: 'شهرداری منطقه و ادارهٔ اصناف',
    partners: ['اتاق اصناف', 'تعاونی‌های محلی'],
    authority: ['شهرداری', 'ادارهٔ اصناف'],
    financialSource: 'تسهیلات خرد و بودجهٔ اقتصادی شهرداری',
    humanResources: 'کارشناس کسب‌وکار و تسهیلگر',
    legalNeeds: 'ضوابط کاربری و مجوز اصناف',
    targetGroup: 'کسب‌وکارهای خرد و خانوارهای مستأجر',
    output: 'تعداد کسب‌وکارهای مجاز و تسهیل‌های اعطاشده',
    outcome: 'فرصت شغلی محلی و سهم هزینهٔ مسکن',
    impact: 'افزایش اشتغال و کاهش فشار اقتصادی خانوار',
    risks: ['تورم و افزایش اجاره', 'تضعیف کسب‌وکار سنتی'],
    sideEffects: ['افزایش ترافیک و فشار بر خدمات'],
    dependencies: ['دادهٔ اجاره و بازار محلی'],
    effects: { economic: 'positive', social: 'neutral', physical: 'neutral', human: 'positive' },
  },
  physical: {
    title: 'بهبود دسترسی خدمات پایه و پیاده‌مداری',
    problem: 'کمبود دسترسی پایدار به خدمات و شبکهٔ عبور و مرور',
    mechanism: 'بهبود مسیرهای پیاده، جانمایی خدمات پایه و رفع نقاط ناامن',
    theoryOfChange: 'اگر دسترسی و کیفیت فضا بهتر شود، استفاده از خدمات و تجربه افزایش می‌یابد.',
    responsible: 'معاونت فنی و عمرانی شهرداری',
    partners: ['شرکت آب و فاضلاب', 'سازمان حمل‌ونقل'],
    authority: ['شهرداری', 'شورای شهر'],
    financialSource: 'بودجهٔ عمرانی شهرداری',
    humanResources: 'کارشناس عمران و GIS',
    legalNeeds: 'مصوبهٔ شورای شهر و ضوابط شهرسازی',
    targetGroup: 'ساکنان با دسترسی کم به خدمات',
    output: 'طول مسیر بهبودیافته و تعداد خدمات افزوده',
    outcome: 'دسترسی به خدمات پایه و حمل‌ونقل پایدار',
    impact: 'بهبود کیفیت زندگی و ایمنی محله',
    risks: ['کندی اجرا', 'تعارض با مالکان'],
    sideEffects: ['آلودگی و اختلال موقت تردد در زمان ساخت'],
    dependencies: ['نقشهٔ شبکه و مالکیت زمین'],
    effects: { physical: 'positive', connectivity: 'positive', natural: 'neutral', economic: 'positive' },
  },
  natural: {
    title: 'پوشش سبز، تاب‌آوری اقلیمی و کاهش خطر',
    problem: 'کمبود فضای سبز و تاب‌آوری در برابر گرما و خطر',
    mechanism: 'درخت‌کاری خرد، سایه‌سازی و مدیریت آب‌گرفتگی نقاط حساس',
    theoryOfChange: 'اگر پوشش سبز و آمادگی اقلیمی افزایش یابد، مواجهه با خطر و پیامدهای گرما کاهش می‌یابد.',
    responsible: 'سازمان پارک‌ها و فضای سبز شهرداری',
    partners: ['مدیریت بحران', 'گروه‌های محلی'],
    authority: ['شهرداری', 'مدیریت بحران شهرستان'],
    financialSource: 'بودجهٔ محیط زیست و تاب‌آوری',
    humanResources: 'کارشناس فضای سبز و اقلیم',
    legalNeeds: 'مصوبهٔ شورای شهر و ضوابط آب',
    targetGroup: 'ساکنان نزدیک نقاط پرخطر و کم‌سبز',
    output: 'تعداد درخت کاشته‌شده و اقدام‌های تاب‌آوری',
    outcome: 'پوشش سبز، دسترسی به فضای سبز و تاب‌آوری',
    impact: 'کاهش خطر و بهبود کیفیت محیطی',
    risks: ['کمبود آب', 'نگهداری ضعیف'],
    sideEffects: ['مصرف آب و افزایش هزینهٔ نگهداری'],
    dependencies: ['دادهٔ مالکیت و آب و هوا'],
    effects: { natural: 'positive', physical: 'positive', human: 'positive', social: 'neutral' },
  },
  cultural: {
    title: 'دارایی فرهنگی و هویت محله‌ای',
    problem: 'ضعف دارایی فرهنگی فعال و انتقال هویت محله',
    mechanism: 'فعال‌سازی مراکز فرهنگی، برنامهٔ روایت محله و مشارکت جوانان',
    theoryOfChange: 'اگر دارایی فرهنگی فعال و در دسترس شود، تعلق و مشارکت فرهنگی افزایش می‌یابد.',
    responsible: 'سازمان فرهنگی هنری شهرداری',
    partners: ['خانهٔ فرهنگ', 'گروه‌های هنری محله'],
    authority: ['شهرداری', 'شورای شهر'],
    financialSource: 'بودجهٔ فرهنگی شهرداری',
    humanResources: 'کارشناس فرهنگی و تسهیلگر',
    legalNeeds: 'مجوز فعالیت فرهنگی',
    targetGroup: 'جوانان و گروه‌های فرهنگی محله',
    output: 'تعداد برنامه‌ها و مراکز فعال‌شده',
    outcome: 'دارایی فرهنگی فعال و مشارکت فرهنگی',
    impact: 'تقویت هویت و انسجام محله',
    risks: ['فعالیت موسمی', 'تسلط گروه‌های خاص'],
    sideEffects: ['افزایش سروصدا در ساعات برنامه'],
    dependencies: ['فضای فرهنگی موجود'],
    effects: { cultural: 'positive', social: 'positive', economic: 'positive' },
  },
  governance: {
    title: 'مشارکت محله و پاسخ‌گویی نهادی',
    problem: 'ضعف مشارکت در تصمیم‌گیری و هماهنگی نهادی',
    mechanism: 'میز خدمت محله، ثبت درخواست‌ها با زمان پاسخ و پاسخ‌گویی دوره‌ای',
    theoryOfChange: 'اگر نهادها به درخواست‌های محله پاسخ دهند و مشارکت واقعی برقرار شود، اثربخشی مداخله‌ها بالا می‌رود.',
    responsible: 'دفتر بازرسی و مشارکت‌های شهرداری',
    partners: ['شورای محله', 'سازمان‌های خدمات‌رسان'],
    authority: ['شهرداری', 'شورای شهر'],
    financialSource: 'بودجهٔ اداری شهرداری',
    humanResources: 'میز خدمت و کارشناس پاسخ‌گویی',
    legalNeeds: 'ابلاغ داخلی و سازوکار ثبت درخواست',
    targetGroup: 'ساکنان و نهادهای محلی',
    output: 'نشست‌های مشارکتی و درخواست‌های حل‌شده',
    outcome: 'پاسخ‌گویی و هماهنگی نهادی',
    impact: 'بهبود اعتماد و اجرای مؤثر اقدام‌ها',
    risks: ['خرابی روند پیگیری', 'کم‌بود اختیار محلی'],
    sideEffects: ['افزایش بار اداری'],
    dependencies: ['سامانهٔ ثبت درخواست'],
    effects: { governance: 'positive', social: 'positive', cultural: 'neutral' },
  },
  connectivity: {
    title: 'حمل‌ونقل عمومی و اتصال دیجیتال',
    problem: 'ضعف اتصال به شبکهٔ شهری، فرصت شغلی و اینترنت',
    mechanism: 'تقویت خطوط انشعابی حمل‌ونقل، مسیر پیاده امن و پوشش اینترنت محله',
    theoryOfChange: 'اگر اتصال فیزیکی و دیجیتال بهتر شود، دسترسی به فرصت‌ها و استفاده از خدمات افزایش می‌یابد.',
    responsible: 'سازمان حمل‌ونقل شهرداری و سازمان فناوری',
    partners: ['اپراتورهای ارتباطی', 'ادارهٔ راه'],
    authority: ['شهرداری', 'شورای شهر'],
    financialSource: 'بودجهٔ حمل‌ونقل و فناوری شهرداری',
    humanResources: 'کارشناس حمل‌ونقل و شبکه',
    legalNeeds: 'مصوبهٔ شورای شهر و مجوز اپراتور',
    targetGroup: 'ساکنان دور از ایستگاه و خدمات دیجیتال',
    output: 'تعداد خطوط تقویت‌شده و نقاط دسترسی دیجیتال',
    outcome: 'دسترسی به حمل‌ونقل پایدار و اتصال دیجیتال',
    impact: 'افزایش دسترسی به فرصت شغلی و خدمات',
    risks: ['هزینهٔ بالای تجهیز', 'همکاری کند اپراتور'],
    sideEffects: ['افزایش تردد و آلودگی موقت'],
    dependencies: ['دادهٔ خطوط و پوشش مخابراتی'],
    effects: { connectivity: 'positive', economic: 'positive', human: 'positive', social: 'neutral' },
  },
}

const STAGE_NUM: Record<string, string> = {
  C: 'ظرفیت', A: 'دسترسی', U: 'استفاده', E: 'تجربه', O: 'پیامد',
}

export interface DesignInput {
  area: Area
  chain: ChainProfile
  bottlenecks: Bottleneck[]
  hypotheses: Hypothesis[]
  capitals: Record<CapitalId, number | null>
  rows: Row[]
  survey?: SurveyScores | null
}

function indicatorCodesForStage(rows: Row[], stage: string): string[] {
  return rows
    .filter((r) => r.role?.split(' ')[0] === STAGE_NUM[stage] && r.value !== null)
    .slice(0, 3)
    .map((r) => `${r.code} ${r.title}`)
}

export function designInterventions(input: DesignInput): Intervention[] {
  const { area, chain, bottlenecks, hypotheses, capitals, rows } = input
  const unique = new Map<string, Bottleneck>()
  for (const b of [...bottlenecks].sort((a, b) => b.drop - a.drop)) {
    const key = `${b.capital}-${b.fromStage}-${b.toStage}`
    if (!unique.has(key)) unique.set(key, b)
  }
  const top = [...unique.values()].slice(0, 4)
  const now = new Date()
  return top.map((b, index) => {
    const template = TEMPLATES[b.capital]
    const capName = capitalLabelFa(b.capital)
    const hypothesis = hypotheses.find((h) => h.bottleneckId === b.id)
    const capitalScore = capitals[b.capital]
    const baselineValue = chain[b.fromStage] ?? capitalScore
    const codes = [...indicatorCodesForStage(rows, b.fromStage), ...indicatorCodesForStage(rows, b.toStage)]
    const baseline = `امتیاز ${STAGE_NUM[b.fromStage]} = ${baselineValue !== null ? baselineValue.toFixed(0) : '—'}؛ ${STAGE_NUM[b.toStage]} = ${chain[b.toStage] !== null ? chain[b.toStage]!.toFixed(0) : '—'}؛ افت گذار = ${b.drop.toFixed(1)} واحد.`
    const targetDate = new Date(now.getTime())
    targetDate.setMonth(targetDate.getMonth() + 12)
    const target = b.drop > 0 ? 10 : 5
    const effects = { ...NEUTRAL_EFFECTS, ...template.effects }
    const intervention: Intervention = {
      id: `int-${b.capital}-${b.fromStage}-${b.toStage}-${index + 1}`,
      title: template.title,
      problem: `${template.problem} (${capName})`,
      bottleneckId: b.id,
      capital: b.capital,
      location: area.name,
      targetGroup: template.targetGroup,
      affectedPopulation: b.affectedPopulation,
      causalHypothesis: hypothesis?.statement ?? `${capName}: افت گذار ${b.fromStage}→${b.toStage} به اندازه ${b.drop.toFixed(1)} واحد.`,
      theoryOfChange: template.theoryOfChange,
      mechanism: template.mechanism,
      responsible: template.responsible,
      partners: template.partners,
      authority: template.authority,
      financialSource: template.financialSource,
      humanResources: template.humanResources,
      legalNeeds: template.legalNeeds,
      capitalCost: null,
      maintenanceCost: null,
      durationMonths: 12,
      dependencies: template.dependencies,
      baseline,
      outputIndicator: template.output,
      outcomeIndicator: `${template.outcome}${codes.length ? ` (${codes.join('، ')})` : ''}`,
      impactIndicator: template.impact,
      targetDate: targetDate.toISOString().slice(0, 10),
      risks: template.risks,
      sideEffects: template.sideEffects,
      stopRule: `اگر پس از ۱۲ ماه امتیاز گذار ${b.fromStage}→${b.toStage} بهبود نیافت، مداخله متوقف و بازطراحی شود.`,
      successCriteria: `افزایش حداقل ${target} واحدی امتیاز ${STAGE_NUM[b.toStage]} یا کاهش افت ${b.fromStage}→${b.toStage} به کمتر از ${Math.max(0, b.drop - 5).toFixed(0)} واحد.`,
      scaleRule: 'در صورت رسیدن به معیار موفقیت در دو پایش متوالی، به محله‌های مشابه گسترش یابد.',
      adjustRule: 'در صورت بهبود جزئی، دامنه یا شدت مداخله اصلاح شود.',
      endRule: 'پس از تثبیت نتیجه و ثبت درس‌آموخته، مداخله پایان یابد.',
      lesson: '',
      status: 'NEEDS_DATA',
      effects,
    }
    intervention.status = safeguardStatus(intervention)
    if (intervention.status === 'ELIGIBLE' && hypothesis && hypothesis.verdict !== 'INCONCLUSIVE') {
      intervention.status = hypothesis.verdict === 'SUPPORTED' ? 'ELIGIBLE' : 'CONDITIONAL'
    }
    return intervention
  })
}

export function buildPortfolio(
  interventions: Intervention[],
  bottlenecks: Bottleneck[],
  chain: ChainProfile,
  coverage: number,
): PriorityScore[] {
  const maxPop = Math.max(1, ...bottlenecks.map((b) => b.affectedPopulation ?? 0))
  const sensitivity: PriorityScore['sensitivity'] = coverage >= 0.5 ? 'stable' : 'unstable'
  return interventions
    .map((iv): PriorityScore => {
      const b = bottlenecks.find((item) => item.id === iv.bottleneckId)
      const severity = Math.min(100, Math.max(0, b?.drop ?? 0) * 3 + (chain.lowBase ? 20 : 0))
      const population = b?.affectedPopulation ? Math.min(100, (b.affectedPopulation / maxPop) * 100) : 30
      const leverage = b && ['A→U', 'C→A'].includes(`${b.fromStage}→${b.toStage}`) ? 80 : 65
      const feasibility = iv.status === 'ELIGIBLE' ? 75 : iv.status === 'CONDITIONAL' ? 60 : iv.status === 'NEEDS_REDESIGN' ? 35 : 25
      const equity = iv.capital === 'human' || iv.capital === 'social' || iv.capital === 'economic' ? 75 : 60
      const score = priorityScore({
        interventionId: iv.id,
        severity,
        population,
        leverage,
        feasibility,
        equity,
      })
      return {
        ...score,
        sensitivity,
        provisional: coverage < 0.75,
      }
    })
    .sort((a, b) => b.priority - a.priority)
}

export interface PriorRunSnapshot {
  axes?: Record<string, number | null> | null
  completedAt?: string | null
  calibration?: string | null
}

export function averageAxes(axes: Record<string, number | null> | null | undefined): number | null {
  if (!axes) return null
  const vals = Object.values(axes).filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
}

/**
 * Evaluates each intervention against its baseline. When a previous run exists,
 * the change in the average K/Q/T/R axis score determines the verdict.
 */
export function evaluateInterventions(
  interventions: Intervention[],
  currentAxes: Record<string, number | null>,
  priorRun?: PriorRunSnapshot | null,
  currentChain?: ChainProfile,
): InterventionEvaluation[] {
  const currentAvg = averageAxes(currentAxes)
  const priorAvg = priorRun?.axes ? averageAxes(priorRun.axes) : null
  const change = currentAvg !== null && priorAvg !== null ? currentAvg - priorAvg : null
  return interventions.map((iv) => {
    const baselineValue = currentAvg
    const targetValue = baselineValue !== null ? Math.min(100, baselineValue + 10) : null
    const notes: string[] = []
    let verdict: DecisionVerdict
    let criteriaMet = false
    if (priorRun?.completedAt) {
      notes.push(`اجرای پیشین (${priorRun.completedAt.slice(0, 10)}) با محور میانگین ${priorAvg !== null ? priorAvg.toFixed(0) : '—'} ثبت شده است.`)
    }
    if (change === null) {
      verdict = 'INSUFFICIENT_EVIDENCE'
      notes.push('خط پایهٔ این اجرا ثبت شد؛ برای ارزیابی، یک اجرای دیگر در همان محدوده لازم است.')
    } else if (change >= 5) {
      verdict = 'SCALE'
      criteriaMet = true
      notes.push(`بهبود ${change.toFixed(1)} واحدی میانگین محورها؛ معیار گسترش برقرار است.`)
    } else if (change > 0) {
      verdict = 'CONTINUE_MONITORING'
      criteriaMet = false
      notes.push(`بهبود جزئی ${change.toFixed(1)} واحدی؛ پایش ادامه یابد.`)
    } else if (change >= -5) {
      verdict = 'MODIFY'
      criteriaMet = false
      notes.push(`تغییر ${change.toFixed(1)} واحدی؛ دامنه یا سازوکار مداخله اصلاح شود.`)
    } else {
      verdict = 'REDESIGN'
      criteriaMet = false
      notes.push(`افت ${Math.abs(change).toFixed(1)} واحدی؛ مداخله بازطراحی شود.`)
    }
    if (currentChain?.primaryBottleneck && iv.bottleneckId.includes(currentChain.primaryBottleneck.replace('→', '-'))) {
      notes.push('این مداخله به گلوگاه اصلی فعلی متصل است.')
    }
    return {
      interventionId: iv.id,
      title: iv.title,
      baselineValue,
      currentValue: currentAvg,
      targetValue,
      change,
      verdict,
      criteriaMet,
      notes,
    }
  })
}

export function evaluationPlanText(evaluations: InterventionEvaluation[], chain: ChainProfile): string {
  if (!evaluations.length) return 'مداخله‌ای برای ارزیابی وجود ندارد؛ ابتدا گلوگاه و مداخله ثبت شود.'
  const first = evaluations[0]
  return `خط پایه ثبت شد (میانگین محورها ${first.baselineValue !== null ? first.baselineValue.toFixed(0) : '—'}). ارزیابی پیگیری با مقایسهٔ اجرای بعدی در همین محدوده و پایش شاخص‌های خروجی انجام می‌شود؛ معیار موفقیت: ${first.criteriaMet ? 'برآورده شد' : 'افزایش حداقل ۵ واحدی میانگین محورها یا کاهش گلوگاه ' + (chain.primaryBottleneck ?? 'اصلی')}.`
}

export function templateFor(indicatorCode: string): string {
  return INDICATOR_BY_CODE[indicatorCode] ? indicatorNameSafe(indicatorCode) : indicatorCode
}

function indicatorNameSafe(code: string): string {
  const def = INDICATOR_BY_CODE[code]
  return def ? `${def.nameFa}${NEGATIVE_INDICATORS.has(code) ? ' (شاخص منفی)' : ''}` : code
}

export function capitalOptions(): { id: CapitalId; nameFa: string }[] {
  return CAPITALS.map((c) => ({ id: c.id, nameFa: c.nameFa }))
}

export function stageLabelFa(stage: string): string {
  return STAGE_NUM[stage] ?? stage
}
