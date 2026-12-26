import { describe, expect, it } from 'vitest'
import { initial } from '../initial'
import { reportFor, type Area } from '../indicators'
import { computeNexus } from './bridge'
import { buildCausalGraph, buildHypotheses } from './causal'
import { buildPortfolio, evaluateInterventions } from './intervention'
import { buildLesson, cosineSimilarity, embedText, rankLessons, type LearningRecord } from './memory'
import { cityReferenceFromMetrics, percentileFromValues } from './calibration'
import { surveyScore } from './scientific'
import { runNexusCycle } from './agents'
import { CAPITALS } from './config'

const vanak: Area = { ...initial }

describe('Nexus causal inference', () => {
  it('builds hypotheses and a causal graph for bottlenecked chains', () => {
    const rows = reportFor(vanak, {})
    const result = computeNexus(vanak, rows)
    expect(result.hypotheses.length).toBeGreaterThan(0)
    expect(result.hypotheses[0].statement).toContain('ونک')
    expect(result.causalGraph.nodes.some((n) => n.kind === 'stage')).toBe(true)
    expect(result.causalGraph.dot).toContain('digraph causal')
    expect(result.decisionCard.causalMap.length).toBe(result.hypotheses.length)
    for (const h of result.hypotheses) {
      expect(['SUPPORTED', 'PARTIALLY_SUPPORTED', 'REJECTED', 'INCONCLUSIVE']).toContain(h.verdict)
      expect(h.supporting.length + h.opposing.length).toBeGreaterThan(0)
    }
  })

  it('marks a hypothesis rejected when there is no drop', () => {
    const rows = reportFor(vanak, {})
    const base = computeNexus(vanak, rows)
    const fakeChain = { ...base.chain, gaps: { CA: -5, AU: 0, UE: 0, EO: 0 }, positiveGaps: { CA: 0, AU: 0, UE: 0, EO: 0 } }
    const bottleneck = base.bottlenecks[0]
    const hyps = buildHypotheses({
      area: vanak,
      chain: fakeChain,
      bottlenecks: [{ ...bottleneck, fromStage: 'C', toStage: 'A', drop: 0 }],
      rows,
      normalizedValues: base.normalizedValues,
      dataQuality: 'low',
      calibration: 'PROVISIONAL',
    })
    expect(hyps[0].verdict).toBe('REJECTED')
    const graph = buildCausalGraph(fakeChain, [], hyps)
    expect(graph.edges.length).toBeGreaterThan(0)
  })
})

describe('Nexus intervention design and evaluation', () => {
  it('designs interventions with baseline, criteria and priority', () => {
    const result = computeNexus(vanak, reportFor(vanak, {}))
    expect(result.interventions.length).toBeGreaterThan(0)
    const first = result.interventions[0]
    expect(first.title.length).toBeGreaterThan(0)
    expect(first.baseline.length).toBeGreaterThan(0)
    expect(first.successCriteria.length).toBeGreaterThan(0)
    expect(first.theoryOfChange.length).toBeGreaterThan(0)
    expect(Object.keys(first.effects).length).toBe(CAPITALS.length)
    expect(['ELIGIBLE', 'CONDITIONAL', 'NEEDS_DATA', 'NEEDS_REDESIGN', 'REJECTED']).toContain(first.status)
    expect(result.priorities.length).toBe(result.interventions.length)
    expect(result.priorities[0].priority).toBeGreaterThanOrEqual(result.priorities[result.priorities.length - 1].priority)
    expect(result.evaluations[0].verdict).toBe('INSUFFICIENT_EVIDENCE')
    expect(result.decisionCard.interventionPortfolio.length).toBe(result.interventions.length)
    expect(result.decisionCard.evaluationPlan.length).toBeGreaterThan(0)
  })

  it('evaluates change against a prior run', () => {
    const result = computeNexus(vanak, reportFor(vanak, {}))
    const baselineAxes = { K: 30, Q: 30, T: 30, R: 30 }
    const up = evaluateInterventions(result.interventions, { K: 45, Q: 45, T: 45, R: 45 }, { axes: baselineAxes, completedAt: '2026-01-01' })
    expect(up[0].verdict).toBe('SCALE')
    expect(up[0].criteriaMet).toBe(true)
    const down = evaluateInterventions(result.interventions, { K: 20, Q: 20, T: 20, R: 20 }, { axes: baselineAxes, completedAt: '2026-01-01' })
    expect(down[0].verdict).toBe('REDESIGN')
  })

  it('portfolio prioritizes higher severity and lower feasibility', () => {
    const result = computeNexus(vanak, reportFor(vanak, {}))
    const portfolio = buildPortfolio(result.interventions, result.bottlenecks, result.chain, 0.4)
    expect(portfolio.every((p) => p.sensitivity === 'unstable')).toBe(true)
    expect(portfolio.some((p) => p.provisional)).toBe(true)
  })
})

describe('Nexus learning memory', () => {
  it('embeds text and ranks similar lessons', () => {
    const a = embedText('گلوگاه دسترسی به استفاده در تهران ونک')
    const b = embedText('گلوگاه دسترسی به استفاده در تهران ونک')
    expect(cosineSimilarity(a, b)).toBeCloseTo(1, 5)
    const base = buildLesson({
      geographyId: '1',
      area: { city: 'تهران', name: 'ونک' },
      calibration: 'CALIBRATED',
      dataQuality: 'low',
      coverage: 0.25,
      chain: { C: 80, A: 70, U: 40, E: 50, O: 55, primaryBottleneck: 'A→U' },
      bottleneck: { id: 'physical-A-U', capital: 'physical', fromStage: 'A', toStage: 'U', drop: 30 },
      hypothesis: { statement: 'افت دسترسی به استفاده', verdict: 'PARTIALLY_SUPPORTED' },
      intervention: { title: 'بهبود دسترسی خدمات پایه', status: 'CONDITIONAL', successCriteria: 'افزایش ۱۰ واحدی' },
    })
    const record: LearningRecord = { id: 'l1', ...base }
    expect(record.credibility).toBe('متوسط')
    expect(record.reviewDate.length).toBe(10)
    const ranked = rankLessons('گلوگاه دسترسی به استفاده تهران ونک', [record], 3)
    expect(ranked.length).toBe(1)
    expect(ranked[0].score).toBeGreaterThan(0)
    expect(rankLessons('موضوع نامرتبط', [record]).length).toBe(0)
  })

  it('retrieves memory matches in the engine', () => {
    const rows = reportFor(vanak, {})
    const first = computeNexus(vanak, rows)
    const lesson = first.lesson!
    const record: LearningRecord = { id: 'l1', ...lesson }
    const second = computeNexus(vanak, rows, { memory: [record] })
    expect(second.learningNotebook).toContain('حافظهٔ یادگیری')
    expect(second.memoryMatches.length).toBeGreaterThan(0)
    expect(second.hypotheses.some((h) => h.supporting.some((s) => s.includes('سابقهٔ مشابه')))).toBe(true)
  })
})

describe('Nexus calibration and survey', () => {
  it('calibrates with a city reference distribution', () => {
    const reference = cityReferenceFromMetrics([
      { metrics: { P4: [80, 100], P5: [70, 100], N1: [60, 100], C1: [2, 1000], R1: [10, 80] } },
      { metrics: { P4: [40, 100], P5: [30, 100], N1: [20, 100], C1: [1, 1000], R1: [60, 80] } },
      { metrics: { P4: [50, 100], P5: [40, 100], N1: [30, 100], C1: [1.5, 1000], R1: [50, 80] } },
      { metrics: { P4: [90, 100], P5: [80, 100], N1: [70, 100], C1: [2.5, 1000], R1: [20, 80] } },
      { metrics: { P4: [60, 100], P5: [50, 100], N1: [40, 100], C1: [0.5, 1000], R1: [40, 80] } },
    ])
    expect(Object.keys(reference)).toContain('P4')
    const karaj: Area = { ...vanak, city: 'کرج' }
    const result = computeNexus(karaj, reportFor(karaj, {}), { reference })
    expect(result.calibrationSources.city.length).toBeGreaterThanOrEqual(3)
    expect(result.decisionCard.calibration).toBe('CALIBRATED')
    expect(percentileFromValues([10, 20, 30], 25, false)).toBeCloseTo(66.667, 2)
    expect(percentileFromValues([10, 20, 30], 25, true)).toBeCloseTo(33.333, 2)
  })

  it('scores the 15-item survey with reverse items and uses it for the chain', () => {
    const answers = { C1: 4, C2: 4, C3: 1, A1: 4, A2: 4, A3: 4, U1: 4, U2: 4, U3: 4, E1: 5, E2: 4, E3: 4, O1: 4, O2: 1, O3: 4 }
    const scores = surveyScore(answers)
    expect(scores.capacity).toBeGreaterThan(60)
    expect(scores.outcome).toBeGreaterThan(60)
    expect(scores.triggers).not.toContain('C3')
    const result = computeNexus(vanak, reportFor(vanak, {}), { survey: scores })
    expect(result.chain.C).toBe(scores.capacity)
    expect(result.decisionCard.calibration).toBe('VALIDATED')
    expect(result.decisionCard.sources).toContain('پیمایش ۱۵ گویهٔ محله')
  })

  it('detects reverse-item triggers', () => {
    const scores = surveyScore({ C3: 5, O2: 5, E1: 1, U2: 1, A1: 1 })
    expect(scores.triggers).toEqual(expect.arrayContaining(['C3', 'O2', 'E1', 'U2', 'A1']))
  })
})

describe('Nexus multi-agent cycle', () => {
  it('runs all agent steps in order and produces a narrative', () => {
    const cycle = runNexusCycle(vanak, reportFor(vanak, {}))
    expect(cycle.steps.length).toBe(10)
    expect(cycle.steps[0].agent).toBe('A03')
    expect(cycle.steps[cycle.steps.length - 1].agent).toBe('A07')
    expect(cycle.steps.every((step) => step.agentName.length > 0)).toBe(true)
    expect(cycle.state.progress).toBe(1)
    expect(cycle.narrative).toContain('ونک')
    const validate = cycle.steps.find((step) => step.key === 'validate')!
    expect(validate.status).toBe('done')
  })

  it('designs interventions inside a cycle', () => {
    const cycle = runNexusCycle(vanak, reportFor(vanak, {}))
    expect(cycle.result.interventions.length).toBeGreaterThan(0)
    expect(cycle.result.decisionCard.learningNotebook.length).toBeGreaterThan(0)
  })
})
