// Causal inference layer: causal graph, hypotheses and verdicts.
import { CAPITALS, INDICATOR_BY_CODE } from './config'
import type { Area, Row } from '../indicators'
import type { Bottleneck, CapitalId, ChainProfile, Hypothesis, HypothesisVerdict, Stage, SurveyScores } from './types'
import type { LearningRecord } from './memory'

const STAGE_LABEL_FA: Record<Stage, string> = {
  C: 'ظرفیت',
  A: 'دسترسی',
  U: 'استفاده',
  E: 'تجربه',
  O: 'پیامد',
}

export interface CausalNode {
  id: string
  label: string
  score: number | null
  kind: 'stage' | 'capital' | 'factor'
}

export interface CausalEdge {
  from: string
  to: string
  label: string
  weight: number
  bottleneckId?: string
}

export interface CausalGraph {
  nodes: CausalNode[]
  edges: CausalEdge[]
  dot: string
}

export function stageLabel(stage: Stage): string {
  return STAGE_LABEL_FA[stage]
}

export function capitalLabelFa(capital: CapitalId): string {
  return CAPITALS.find((c) => c.id === capital)?.nameFa ?? capital
}

export function rowsForStage(rows: Row[], stage: Stage): Row[] {
  return rows.filter((row) => row.role?.split(' ')[0] === STAGE_LABEL_FA[stage])
}

export function buildCausalGraph(
  chain: ChainProfile,
  bottlenecks: Bottleneck[],
  hypotheses: Hypothesis[] = [],
): CausalGraph {
  const nodes: CausalNode[] = (['C', 'A', 'U', 'E', 'O'] as Stage[]).map((stage) => ({
    id: stage,
    label: `${STAGE_LABEL_FA[stage]} (${stage})`,
    score: chain[stage],
    kind: 'stage',
  }))
  const edges: CausalEdge[] = []
  const transitions: { from: Stage; to: Stage; gap: number | null }[] = [
    { from: 'C', to: 'A', gap: chain.gaps.CA },
    { from: 'A', to: 'U', gap: chain.gaps.AU },
    { from: 'U', to: 'E', gap: chain.gaps.UE },
    { from: 'E', to: 'O', gap: chain.gaps.EO },
  ]
  for (const t of transitions) {
    if (t.gap === null) continue
    edges.push({
      from: t.from,
      to: t.to,
      label: t.gap > 0 ? `افت ${t.gap.toFixed(1)}` : `افزایش ${Math.abs(t.gap).toFixed(1)}`,
      weight: Math.max(0, t.gap),
    })
  }
  for (const h of hypotheses) {
    const bottleneck = bottlenecks.find((b) => b.id === h.bottleneckId)
    if (!bottleneck) continue
    const id = `cap-${bottleneck.capital}`
    if (!nodes.some((n) => n.id === id)) {
      nodes.push({
        id,
        label: capitalLabelFa(bottleneck.capital),
        score: null,
        kind: 'capital',
      })
    }
    if (bottleneck.fromStage !== bottleneck.toStage) {
      edges.push({
        from: id,
        to: bottleneck.toStage,
        label: h.verdict === 'SUPPORTED' ? 'شاهد حمایتی' : h.verdict === 'PARTIALLY_SUPPORTED' ? 'شاهد نسبی' : 'فرضیه',
        weight: bottleneck.drop,
        bottleneckId: bottleneck.id,
      })
    }
  }
  const dot = [
    'digraph causal {',
    ...nodes.map((n) => `  "${n.id}" [label="${n.label}"];`),
    ...edges.map((e) => `  "${e.from}" -> "${e.to}" [label="${e.label}"];`),
    '}',
  ].join('\n')
  return { nodes, edges, dot }
}

export interface HypothesisInput {
  area: Area
  chain: ChainProfile
  bottlenecks: Bottleneck[]
  rows: Row[]
  normalizedValues: Record<string, number | null>
  survey?: SurveyScores | null
  dataQuality: string
  calibration: string
  memory?: { record: LearningRecord; score: number }[]
}

function evidenceSourcesFor(rows: Row[]): number {
  const sources = new Set<string>()
  for (const row of rows) {
    if (row.value === null) continue
    if (row.inputs) sources.add('OSM/WorldPop')
    if (row.finding?.confirmed) sources.add('confirmed_finding')
    if (row.ara) sources.add('ARA')
  }
  return sources.size
}

/**
 * Builds one causal hypothesis per bottleneck and assigns a deterministic
 * verdict from the available evidence.
 */
export function buildHypotheses(input: HypothesisInput): Hypothesis[] {
  const { area, chain, bottlenecks, rows, normalizedValues, survey, dataQuality, calibration, memory = [] } = input
  const max = 6
  const selected = [...bottlenecks].sort((a, b) => b.drop - a.drop).slice(0, max)
  const hypotheses: Hypothesis[] = []

  for (const b of selected) {
    const fromLabel = stageLabel(b.fromStage)
    const toLabel = stageLabel(b.fromStage === b.toStage ? b.toStage : b.toStage)
    const fromScore = chain[b.fromStage]
    const toScore = chain[b.toStage]
    const cap = capitalLabelFa(b.capital)
    const statement =
      b.fromStage === b.toStage
        ? `در ${area.name}، پایهٔ ${cap} ضعیف است (${fromScore !== null ? fromScore.toFixed(0) : '—'} از ۱۰۰).`
        : `در ${area.name}، افت گذار ${fromLabel}→${toLabel} (${b.drop.toFixed(1)} واحد) در ${cap} از ناهم‌ترازی ${fromLabel} (${fromScore !== null ? fromScore.toFixed(0) : '—'}) با ${toLabel} (${toScore !== null ? toScore.toFixed(0) : '—'}) ناشی می‌شود.`

    const friction =
      b.fromStage === b.toStage
        ? `ظرفیت پایهٔ ${fromLabel} کمتر از آستانهٔ ۴۰ است.`
        : `شکاف ${fromLabel}→${toLabel} نشان می‌دهد ${fromLabel} به ${toLabel} تبدیل نمی‌شود.`

    const fromRows = rowsForStage(rows, b.fromStage).filter((r) => r.value !== null)
    const toRows = rowsForStage(rows, b.toStage).filter((r) => r.value !== null)

    const supporting: string[] = []
    const opposing: string[] = []
    for (const row of toRows.slice(0, 3)) {
      const v = normalizedValues[row.code]
      if (v === null || v === undefined) continue
      if (v < 55) supporting.push(`${row.code} ${row.title}: امتیاز ${v.toFixed(0)} از ۱۰۰ (زیر آستانهٔ ۵۵).`)
      else if (v >= 75) opposing.push(`${row.code} ${row.title}: امتیاز بالا (${v.toFixed(0)}) با افت ${toLabel} هم‌خوان نیست.`)
    }
    for (const row of fromRows.slice(0, 2)) {
      const v = normalizedValues[row.code]
      if (v === null || v === undefined) continue
      if (v >= 60 && b.fromStage !== b.toStage) {
        supporting.push(`${row.code} ${row.title}: ${fromLabel} نسبتاً خوب (${v.toFixed(0)}) ولی ${toLabel} پایین است.`)
      }
    }
    if (survey) {
      const layerKey: Record<Stage, keyof SurveyScores> = {
        C: 'capacity',
        A: 'access',
        U: 'use',
        E: 'experience',
        O: 'outcome',
      }
      const score = survey[layerKey[b.toStage]]
      if (typeof score === 'number') {
        if (score < 55) supporting.push(`پیمایش: امتیاز ${toLabel} = ${score.toFixed(0)} از ۱۰۰.`)
        else opposing.push(`پیمایش: امتیاز ${toLabel} = ${score.toFixed(0)} از ۱۰۰.`)
      }
      if (survey.triggers?.length) {
        supporting.push(`محرک‌های پیمایش: ${survey.triggers.join('، ')}.`)
      }
    }
    for (const match of memory.filter((m) => m.record.context.includes(cap)).slice(0, 2)) {
      supporting.push(`سابقهٔ مشابه (${(match.score * 100).toFixed(0)}٪): ${match.record.lesson}`)
    }
    if (dataQuality === 'low') {
      opposing.push('پوشش شاخص‌ها پایین است؛ ممکن است شکاف واقعی نباشد و از خطای اندازه‌گیری بیاید.')
    }
    if (calibration === 'PROVISIONAL') {
      opposing.push('کالیبراسیون موقت است؛ مقیاس امتیازها با مرجع شهری سنجیده نشده است.')
    }

    const missing: string[] = []
    if (toRows.length < 2) missing.push(`شاخص‌های کافی برای ${toLabel}`)
    if (!survey) missing.push('دادهٔ پیمایش ۱۵ گویه برای C/A/U/E/O')
    if (b.fromStage !== b.toStage && (fromScore === null || toScore === null)) {
      missing.push(`امتیاز یکی از دو مرحلهٔ ${fromLabel} یا ${toLabel}`)
    }
    if (!memory.length) missing.push('سابقهٔ اجراهای پیشین برای مقایسه')

    let verdict: HypothesisVerdict
    if (b.drop <= 0 && b.fromStage !== b.toStage) {
      verdict = 'REJECTED'
    } else if (supporting.length >= 2 && opposing.length === 0) {
      verdict = 'SUPPORTED'
    } else if (supporting.length >= 1 && supporting.length > opposing.length) {
      verdict = 'PARTIALLY_SUPPORTED'
    } else if (!supporting.length && !opposing.length) {
      verdict = 'INCONCLUSIVE'
    } else if (supporting.length === 0 && opposing.length >= 1) {
      verdict = 'INCONCLUSIVE'
    } else {
      verdict = 'PARTIALLY_SUPPORTED'
    }

    const mediators = toRows.slice(0, 4).map((r) => `${r.code} ${r.title}`)
    const confounders = [
      'جمعیت و ساختار سنی محله',
      dataQuality === 'good' ? 'کیفیت دادهٔ کلی خوب است ولی متغیرهای زمینه‌ای سنجیده نشده‌اند' : 'کیفیت پایین داده و شکاف پوشش شاخص‌ها',
    ]
    const moderators = [
      area.geography?.population ? `جمعیت ${area.geography.population.toLocaleString('fa-IR')}` : 'جمعیت نامشخص',
      'سطح درآمد و هزینهٔ خانوار',
      'فاصله از مرکز شهر',
    ]
    const alternatives = [
      `کمبود داده یا خطای اندازه‌گیری در ${toLabel}`,
      `تفاوت تقاضا و عرضه در ${toLabel}`,
      'تفاوت تعریف شاخص‌های آرا و محاسبهٔ اطلس',
    ]

    hypotheses.push({
      id: `hyp-${b.id}`,
      bottleneckId: b.id,
      statement,
      friction,
      causalGraph: null,
      confounders,
      mediators,
      moderators,
      alternatives,
      supporting,
      opposing,
      missing,
      sourceIndependence: evidenceSourcesFor([...fromRows, ...toRows]),
      temporalPrecedence: fromScore !== null && toScore !== null && b.fromStage !== b.toStage,
      verdict,
    })
  }

  for (const h of hypotheses) {
    const b = selected.find((item) => item.id === h.bottleneckId)
    if (b) h.causalGraph = buildCausalGraph(chain, [b], [h]).dot
  }
  return hypotheses
}

export function causalEvidenceLevel(verdict: HypothesisVerdict): 'initial_hypothesis' | 'convergent_evidence' | 'tested_hypothesis' {
  if (verdict === 'SUPPORTED') return 'convergent_evidence'
  return 'initial_hypothesis'
}

/** Indicator code helper used by tests and templates. */
export function indicatorName(code: string): string {
  return INDICATOR_BY_CODE[code]?.nameFa ?? code
}
