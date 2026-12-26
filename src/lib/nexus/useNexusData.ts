import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { loadCityReference, loadNexusMemory, loadNexusSurvey, saveNexusSurvey } from '../nexus.functions'
import { surveyScore } from './scientific'
import type { ReferenceMap } from './calibration'
import type { LearningRecord } from './memory'
import type { PriorRunSnapshot } from './intervention'
import type { SurveyScores } from './types'

export interface MemoryRun {
  id: string
  geographyId: string
  axes: Record<string, number | null> | null
  coverage: number | null
  calibration: string
  completedAt: string | null
  timePeriod: string
}

export function useCityReference(cityId?: string | null) {
  const [reference, setReference] = useState<ReferenceMap | null>(null)
  const [districtCount, setDistrictCount] = useState(0)
  useEffect(() => {
    let active = true
    if (!cityId) {
      setReference(null)
      setDistrictCount(0)
      return
    }
    loadCityReference({ data: cityId })
      .then((result) => {
        if (!active) return
        setReference(result.reference)
        setDistrictCount(result.districts)
      })
      .catch(() => {
        if (!active) return
        setReference(null)
        setDistrictCount(0)
      })
    return () => {
      active = false
    }
  }, [cityId])
  return { reference, districtCount }
}

export function useNexusMemory(geographyId?: string | null) {
  const [runs, setRuns] = useState<MemoryRun[]>([])
  const [lessons, setLessons] = useState<LearningRecord[]>([])
  const mountedAt = useRef(new Date().toISOString())
  useEffect(() => {
    let active = true
    if (!geographyId) {
      setRuns([])
      setLessons([])
      return
    }
    loadNexusMemory({ data: { geographyId } })
      .then((result) => {
        if (!active) return
        setRuns(result.runs as MemoryRun[])
        setLessons(result.lessons as unknown as LearningRecord[])
      })
      .catch(() => {
        if (!active) return
        setRuns([])
        setLessons([])
      })
    return () => {
      active = false
    }
  }, [geographyId])
  const priorRun: PriorRunSnapshot | null = useMemo(() => {
    const previous = runs.find((run) => run.completedAt && run.completedAt < mountedAt.current)
    return previous
      ? { axes: previous.axes, completedAt: previous.completedAt, calibration: previous.calibration }
      : null
  }, [runs])
  return { runs, lessons, priorRun }
}

export function useNexusSurvey(geographyId?: string | null) {
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const scores: SurveyScores | null = useMemo(
    () => (Object.keys(answers).length ? surveyScore(answers) : null),
    [answers],
  )
  useEffect(() => {
    let active = true
    setAnswers({})
    setMessage('')
    if (!geographyId) return
    loadNexusSurvey({ data: { geographyId } })
      .then((result) => {
        if (!active || !result) return
        setAnswers(result.answers)
        setMessage(`پیمایش ذخیره‌شده بارگذاری شد (${result.createdAt.slice(0, 10)}).`)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [geographyId])
  const setAnswer = useCallback((code: string, value: number) => {
    setAnswers((previous) => ({ ...previous, [code]: value }))
  }, [])
  const save = useCallback(async () => {
    if (!geographyId || !Object.keys(answers).length) return false
    setSaving(true)
    setMessage('')
    try {
      const result = await saveNexusSurvey({ data: { geographyId, answers } })
      setMessage(result.saved ? 'پاسخ‌های پیمایش ذخیره شد و در تحلیل اعمال شد.' : 'ذخیره انجام نشد.')
      return result.saved
    } catch {
      setMessage('ذخیرهٔ پیمایش ناموفق بود. پایگاه داده را بررسی کنید.')
      return false
    } finally {
      setSaving(false)
    }
  }, [geographyId, answers])
  return { answers, setAnswer, setAnswers, scores, save, saving, message }
}
