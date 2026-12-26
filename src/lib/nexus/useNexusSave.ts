import { useEffect, useRef } from 'react'
import type { Area, Findings, Row } from '../indicators'
import { computeNexus, type NexusOptions } from './bridge'
import { saveNexusRun } from '../nexus.functions'

export function useNexusSave(area: Area, rows: Row[], findings: Findings, options: NexusOptions = {}) {
  const lastSaved = useRef('')
  useEffect(() => {
    if (!area.id) return
    const surveyKey = options.survey ? JSON.stringify(options.survey) : ''
    const referenceKey = options.reference ? `ref:${Object.keys(options.reference).length}` : ''
    const key = `${area.id}|${Object.entries(findings)
      .map(([code, finding]) => `${code}:${finding?.value}`)
      .join(',')}|${surveyKey}|${referenceKey}`
    if (lastSaved.current === key) return
    lastSaved.current = key
    const result = computeNexus(area, rows, options)
    saveNexusRun({
      data: {
        geographyId: String(area.id),
        timePeriod: '2025',
        axes: { K: result.axes.K, Q: result.axes.Q, T: result.axes.T, R: result.axes.R },
        coverage: result.decisionCard.indicatorCoverage,
        calibration: result.decisionCard.calibration,
        bottlenecks: result.bottlenecks.map((b) => ({
          capital: b.capital,
          fromStage: b.fromStage,
          toStage: b.toStage,
          drop: b.drop,
          destinationScore: b.destinationScore,
          address: b.address as unknown as Record<string, unknown>,
          affectedPopulation: b.affectedPopulation,
          dataQuality: b.dataQuality,
          independentSources: b.independentSources,
          uncertainty: b.uncertainty,
          supportingEvidence: b.supportingEvidence,
          opposingEvidence: b.opposingEvidence,
          confidence: b.confidence,
          nextDataNeed: b.nextDataNeed,
        })),
        lesson: result.lesson,
        interventions: result.interventions as unknown as Record<string, unknown>[],
      },
    }).catch(() => {})
  }, [area.id, findings, options.survey, options.reference])
}
