// Reference-distribution calibration for NEXUS indicator scores.
// Tehran uses ARA reference percentiles; other cities use the city's own
// district distribution (P10-P90 building blocks) from the atlas database.
import { calculate, type Area } from '../indicators'
import { INDICATOR_BY_CODE } from './config'

export interface ReferenceDistribution {
  values: number[]
  lowerIsBetter: boolean
  source: string
  unit?: string
  sampleSize: number
}

export type ReferenceMap = Record<string, ReferenceDistribution>

export const MIN_CITY_REFERENCE_SAMPLES = 5

export function percentileFromValues(values: number[], value: number, lowerIsBetter: boolean): number | null {
  if (!values.length || !Number.isFinite(value)) return null
  let lo = 0
  let hi = values.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (values[mid] <= value) lo = mid + 1
    else hi = mid
  }
  const pct = (lo / values.length) * 100
  return lowerIsBetter ? 100 - pct : pct
}

export function medianOf(values: number[]): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export function quantileOf(sorted: number[], q: number): number | null {
  if (!sorted.length) return null
  const pos = (sorted.length - 1) * Math.max(0, Math.min(1, q))
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  if (lo === hi) return sorted[lo]
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo)
}

export interface CityMetricSample {
  metrics?: Record<string, [number, number]>
}

/**
 * Builds a reference distribution per indicator from the metrics of all
 * districts in one city. Codes with fewer than `minSamples` values are left
 * out so that they stay PROVISIONAL.
 */
export function cityReferenceFromMetrics(
  samples: CityMetricSample[],
  source = 'توزیع شهری اطلس',
  minSamples = MIN_CITY_REFERENCE_SAMPLES,
): ReferenceMap {
  const buckets: Record<string, number[]> = {}
  for (const sample of samples) {
    const metrics = sample.metrics
    if (!metrics) continue
    for (const [code, inputs] of Object.entries(metrics)) {
      if (!Array.isArray(inputs) || !inputs.length) continue
      const def = INDICATOR_BY_CODE[code]
      if (!def) continue
      const value = calculate(code, inputs)
      if (value === null || !Number.isFinite(value)) continue
      ;(buckets[code] ??= []).push(value)
    }
  }
  const reference: ReferenceMap = {}
  for (const [code, values] of Object.entries(buckets)) {
    if (values.length < minSamples) continue
    const def = INDICATOR_BY_CODE[code]
    reference[code] = {
      values: values.sort((a, b) => a - b),
      lowerIsBetter: def.direction === 'negative',
      source,
      sampleSize: values.length,
    }
  }
  return reference
}

/**
 * Extracts metric samples from district/city geographies returned by the API.
 */
export function samplesFromAreas(areas: Pick<Area, 'geography'>[]): CityMetricSample[] {
  return areas.map((area) => ({ metrics: area.geography?.metrics }))
}
