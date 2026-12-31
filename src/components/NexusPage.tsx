import { useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Activity, AlertTriangle, ArrowRight, BookOpen, Brain, ClipboardList, Database, Layers, Network, ShieldCheck,
} from 'lucide-react'
import { SearchPanel, capital } from './SearchPanel'
import { NexusCard } from './NexusCard'
import { ProcessTimeline } from './ProcessTimeline'
import { NetworkPanel } from './NetworkPanel'
import { AraPanel } from './AraPanel'
import { CausalInterventionPanel } from './CausalInterventionPanel'
import { MemoryPanel } from './MemoryPanel'
import { SurveyPanel } from './SurveyPanel'
import { initial, surroundings } from '../lib/initial'
import { listDistricts } from '../lib/atlas.functions'
import { number, reportFor, type Area, type Findings, type Point } from '../lib/indicators'
import { runNexusCycle } from '../lib/nexus/agents'
import type { NexusOptions } from '../lib/nexus/bridge'
import { analyzeNetwork, type NeighborPoint } from '../lib/nexus/network'
import { useNexusSave } from '../lib/nexus/useNexusSave'
import { useCityReference, useNexusMemory, useNexusSurvey } from '../lib/nexus/useNexusData'
import { CAPITALS } from '../lib/nexus/config'

const tabs = [
  { label: 'کارت تصمیم', icon: Activity },
  { label: 'چرخهٔ اجرا', icon: Brain },
  { label: 'علّی و مداخله', icon: ShieldCheck },
  { label: 'حافظه و یادگیری', icon: BookOpen },
  { label: 'پیمایش', icon: ClipboardList },
  { label: 'گلوگاه‌ها و داده', icon: AlertTriangle },
  { label: 'شبکه و GIS', icon: Network },
  { label: 'دادهٔ آرا', icon: Layers },
]

export function NexusPage({ initialTab }: { initialTab?: number } = {}) {
  const [area, setArea] = useState<Area>({ ...initial, context: capital })
  const [findings] = useState<Findings>({})
  const [tab, setTab] = useState(Math.min(Math.max(initialTab ?? 0, 0), tabs.length - 1))
  const [neighbors, setNeighbors] = useState<NeighborPoint[]>([])
  const rows = useMemo(() => reportFor(area, findings), [area, findings])
  const geographyId = area.id ? String(area.id) : null
  const cityId = area.geography?.cityId ?? area.context?.id ?? initial.geography?.cityId ?? null
  const { reference } = useCityReference(cityId)
  const { runs, lessons, priorRun } = useNexusMemory(geographyId)
  const survey = useNexusSurvey(geographyId)
  const options = useMemo<NexusOptions>(
    () => ({ survey: survey.scores, reference, memory: lessons, priorRun }),
    [survey.scores, reference, lessons, priorRun],
  )
  useNexusSave(area, rows, findings, options)
  const cycle = useMemo(() => runNexusCycle(area, rows, options), [area, rows, options])
  const result = cycle.result
  const network = useMemo(() => analyzeNetwork(area, neighbors), [area, neighbors])

  useEffect(() => {
    let active = true
    if (area.id === initial.id) {
      setNeighbors(surroundings.map((n) => ({ id: n.id, name: n.name, point: n.point as Point })))
      return
    }
    const areaCityId = area.geography?.cityId
    if (!areaCityId) {
      setNeighbors([])
      return
    }
    listDistricts({ data: areaCityId })
      .then((list) => {
        if (active) setNeighbors(list.map((d) => ({ id: d.id, name: d.name, point: d.point })))
      })
      .catch(() => {
        if (active) setNeighbors([])
      })
    return () => {
      active = false
    }
  }, [area])

  const capitalName = (id: string) => CAPITALS.find((c) => c.id === id)?.nameFa ?? id
  const { bottlenecks } = result
  const missingRows = rows.filter((row) => row.value === null)

  return (
    <>
      <header>
        <div className="wrap toolbar">
          <Link className="brand" to="/"><img src="/favicon.svg" alt="" />محله‌نما</Link>
          <nav>
            <Link to="/">اطلس محله‌ها</Link>
            <Link className="current" to="/nexus"><Brain />عامل فراشناختی</Link>
          </nav>
        </div>
      </header>
      <main className="wrap nx-page" id="nexus">
        <section className="nx-banner">
          <div className="nx-banner-icon"><Brain size={26} /></div>
          <div>
            <span className="nx-eyebrow">URBAN NEXUS Ω</span>
            <h1>عامل فراشناختی</h1>
            <p>تحلیل کیفیت محله، استنتاج علّی، طراحی و ارزیابی مداخله، پیمایش و یادگیری برای هر محدوده.</p>
          </div>
        </section>
        <SearchPanel area={area} select={(next) => setArea(next)} />
        <section className="panel report nx-panel" id="report">
          <div className="tabs nx-tabs">
            {tabs.map(({ icon: Icon, label }, index) => (
              <button key={label} aria-pressed={tab === index} onClick={() => setTab(index)}>
                <Icon />{label}
              </button>
            ))}
          </div>
          {tab === 0 && <NexusCard area={area} rows={rows} result={result} />}
          {tab === 1 && <ProcessTimeline area={area} cycle={cycle} />}
          {tab === 2 && <CausalInterventionPanel area={area} result={result} />}
          {tab === 3 && <MemoryPanel area={area} result={result} runs={runs} lessons={lessons} />}
          {tab === 4 && (
            <SurveyPanel
              answers={survey.answers}
              scores={survey.scores}
              onChange={survey.setAnswer}
              onSave={survey.save}
              saving={survey.saving}
              message={survey.message}
              hasArea={Boolean(geographyId)}
            />
          )}
          {tab === 5 && (
            <div className="subsection">
              <div className="nx-section-head">
                <h3><AlertTriangle size={18} /> گلوگاه‌های شناسایی‌شده</h3>
                <span className="nx-chip">چرخهٔ C→A→U→E→O</span>
              </div>
              {!bottlenecks.length && <p>گلوگاهی با دادهٔ موجود شناسایی نشد.</p>}
              {bottlenecks.length > 0 && (
                <div className="nx-bt-list">
                  {bottlenecks.map((b) => (
                    <article className="nx-bt-card" key={b.id}>
                      <div className="nx-bt-headline">
                        <strong>{capitalName(b.capital)}</strong>
                        <span className="nx-bt-transition">گذار {b.fromStage} → {b.toStage}</span>
                        <span className="nx-bt-drop">افت {number(b.drop, 1)}</span>
                      </div>
                      <div className="nx-bt-meta">
                        <span>کیفیت داده: {b.dataQuality}</span>
                        <span>عدم قطعیت: {number(b.uncertainty * 100, 0)}٪</span>
                        <span>اعتماد: {b.confidence}</span>
                        {b.nextDataNeed && <span>نیاز داده‌ای بعدی: {b.nextDataNeed}</span>}
                      </div>
                    </article>
                  ))}
                </div>
              )}
              <div className="nx-section-head">
                <h4><Database size={16} /> شکاف داده</h4>
                <span className="nx-chip">
                  {number(missingRows.length, 0)} از {number(rows.length, 0)} شاخص
                </span>
              </div>
              {!missingRows.length && <p>همهٔ ۴۰ شاخص مقدار دارند.</p>}
              {missingRows.length > 0 && (
                <ul className="nexus-list">
                  {missingRows.map((row) => (
                    <li key={row.code}>
                      <bdi>{row.code}</bdi> {row.title} — {row.inputs ? 'دادهٔ ورودی ناقص' : 'نیازمند دادهٔ پیمایش یا ثبتی'}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {tab === 6 && <NetworkPanel area={area} analysis={network} />}
          {tab === 7 && <AraPanel area={area} rows={rows} />}
        </section>
        <p className="nexus-back">
          <Link to="/"><ArrowRight size={15} /> بازگشت به اطلس محله‌ها</Link>
        </p>
      </main>
    </>
  )
}
