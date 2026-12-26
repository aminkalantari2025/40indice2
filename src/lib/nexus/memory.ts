// Learning memory with deterministic local vector retrieval (no external service).
// Records map 1:1 to the nexus_learning_memory table columns.

export interface LearningRecord {
  id: string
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

export type LessonInput = Omit<LearningRecord, 'id'>

export interface MemoryMatch {
  record: LearningRecord
  score: number
}

const VECTOR_SIZE = 64

function tokens(text: string): string[] {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(' ')
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
}

function hash(token: string): number {
  let h = 2166136261
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}

/** Deterministic hashed bag-of-words embedding (64 dimensions). */
export function embedText(text: string): number[] {
  const vector = new Array<number>(VECTOR_SIZE).fill(0)
  for (const token of tokens(text)) {
    let bucket = hash(token) % VECTOR_SIZE
    let sign = hash(`${token}:sign`) % 2 === 0 ? 1 : -1
    // Signed hashing can cancel on collisions; spread to two buckets for stability.
    vector[bucket] += sign
    bucket = (bucket + 17) % VECTOR_SIZE
    sign = -sign
    vector[bucket] += sign
  }
  const norm = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0))
  if (norm > 0) {
    for (let i = 0; i < vector.length; i++) vector[i] /= norm
  }
  return vector
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || !a.length) return 0
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  if (na === 0 || nb === 0) return 0
  return dot / Math.sqrt(na * nb)
}

export function lessonText(record: LearningRecord): string {
  return [
    record.problem,
    record.hypothesis,
    record.intervention,
    record.context,
    record.lesson,
    record.rule,
    record.reuseCondition,
  ].join(' ')
}

/** Retrieves the most similar past lessons for a query text. */
export function rankLessons(query: string, records: LearningRecord[], limit = 5): MemoryMatch[] {
  if (!records.length || !query.trim()) return []
  const q = embedText(query)
  return records
    .map((record) => ({ record, score: Math.max(0, cosineSimilarity(q, embedText(lessonText(record)))) }))
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}

export function memoryQueryText(parts: {
  city?: string
  name?: string
  capital?: string
  transition?: string
  statement?: string
  triggers?: string[]
}): string {
  return [parts.city, parts.name, parts.capital, parts.transition, parts.statement, ...(parts.triggers ?? [])]
    .filter(Boolean)
    .join(' ')
}

export interface LessonBuildInput {
  geographyId: string
  area: { city: string; name: string; id?: number | string }
  calibration: string
  dataQuality: string
  coverage: number
  chain: { C: number | null; A: number | null; U: number | null; E: number | null; O: number | null; primaryBottleneck: string | null }
  bottleneck?: { id: string; capital: string; fromStage: string; toStage: string; drop: number } | null
  hypothesis?: { statement: string; verdict: string }
  intervention?: { title: string; status: string; successCriteria: string }
  region?: { population: number | null; area: number | null }
  now?: Date
}

const CAPITAL_FA: Record<string, string> = {
  human: 'سرمایه انسانی', social: 'سرمایه اجتماعی', economic: 'سرمایه اقتصادی', physical: 'سرمایه کالبدی',
  natural: 'سرمایه طبیعی', cultural: 'سرمایه فرهنگی', governance: 'سرمایه نهادی', connectivity: 'سرمایه شبکه‌ای',
}

export function buildLesson(input: LessonBuildInput): LessonInput {
  const now = input.now ?? new Date()
  const review = new Date(now.getTime())
  review.setMonth(review.getMonth() + 6)
  const capLabel = input.bottleneck ? (CAPITAL_FA[input.bottleneck.capital] ?? input.bottleneck.capital) : ''
  const capText = input.bottleneck
    ? `${capLabel} (${input.bottleneck.capital}) · گذار ${input.bottleneck.fromStage}→${input.bottleneck.toStage}`
    : 'بدون گلوگاه مشخص'
  const credibility =
    input.calibration === 'VALIDATED'
      ? 'بالا'
      : input.calibration === 'CALIBRATED'
        ? input.dataQuality === 'good'
          ? 'بالا'
          : 'متوسط'
        : 'پایین'
  return {
    missionId: `district-${input.geographyId}`,
    problem: input.bottleneck
      ? `افت ${input.bottleneck.drop.toFixed(1)} واحدی گذار ${input.bottleneck.fromStage}→${input.bottleneck.toStage} در ${capLabel}`
      : `پوشش ناکافی شاخص‌ها (${(input.coverage * 100).toFixed(0)}٪)`,
    hypothesis: input.hypothesis?.statement ?? 'فرضیهٔ علّی کافی ثبت نشد.',
    decision: `کالیبراسیون ${input.calibration} · کیفیت داده ${input.dataQuality} · پوشش ${(input.coverage * 100).toFixed(0)}٪`,
    intervention: input.intervention ? `${input.intervention.title} (${input.intervention.status})` : 'مداخله‌ای طراحی نشد',
    context: `${input.area.city} · ${input.area.name} · ${capText} · گلوگاه اصلی ${input.chain.primaryBottleneck ?? 'نامشخص'}`,
    baseline: `C=${fmt(input.chain.C)} A=${fmt(input.chain.A)} U=${fmt(input.chain.U)} E=${fmt(input.chain.E)} O=${fmt(input.chain.O)}، جمعیت ${input.region?.population ?? 'نامشخص'}`,
    outcome: 'در انتظار اجرای مداخله و ارزیابی پیگیری',
    sideEffect: 'ارزیابی نشده؛ در نخستین پایش پس از اجرا ثبت می‌شود.',
    cause: input.hypothesis?.verdict ?? 'INCONCLUSIVE',
    lesson: input.bottleneck
      ? `در ${input.area.name} گلوگاه ${input.bottleneck.fromStage}→${input.bottleneck.toStage} در ${capLabel} با کالیبراسیون ${input.calibration} شناسایی شد؛ پیش از مداخله، دادهٔ پیمایش و پایش تکرار شوند.`
      : `برای ${input.area.name} دادهٔ کافی برای گلوگاه‌یابی نبود؛ گردآوری دادهٔ پیمایش و ثبتی اولویت دارد.`,
    rule: input.bottleneck
      ? `اگر افت ${input.bottleneck.fromStage}→${input.bottleneck.toStage} بیش از ۱۵ واحد باشد، مداخله در ${capLabel} پیشنهاد شود.`
      : 'اگر پوشش شاخص‌ها کمتر از ۵۰٪ باشد، نتیجه PROVISIONAL بماند.',
    reuseCondition: input.intervention?.successCriteria ?? 'در محله‌های با شرایط جمعیتی و کالبدی مشابه.',
    reviewDate: review.toISOString().slice(0, 10),
    credibility,
    humanApproval: 'pending',
  }
}

function fmt(value: number | null): string {
  return value === null ? '—' : value.toFixed(0)
}
