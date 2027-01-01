import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Bar } from 'react-chartjs-2'
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js'
import { Activity, AlertTriangle, BarChart3, Bell, BookOpen, Building2, ChevronLeft, ClipboardCheck, Database, FileJson, FileSpreadsheet, FolderPlus, HeartPulse, Landmark, Layers, List, MapPin, Network, Pencil, Printer, Search, UserRound } from 'lucide-react'
import { AtlasMap } from '../components/AtlasMap'
import { getDistrict, listCities, listDistricts, listObservations, saveObservation } from '../lib/atlas.functions'
import { createNeighborhoodIntervention } from '../lib/nexus.functions'
import { initial } from '../lib/initial'
import { download, geoDownload, reportFor } from '../lib/indicators'
import { categories, demographicFields, type City, type District, type Entry } from '../lib/indicators'
import './neighborhood.css'

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend)

export const Route = createFileRoute('/neighborhood')({
  head: () => ({ meta: [{ title: 'محله‌نگار | سرزمین هوشمند من' }] }),
  component: Neighborhood,
})

const abbasabad = { cityId: '1000004001105', districtId: 9914 }

const tabs = [
  { id: 'map', title: 'نقشه محله', icon: MapPin },
  { id: 'network', title: 'شبکه روابط', icon: Network },
  { id: 'list', title: 'فهرست', icon: List },
  { id: 'stats', title: 'آمار و نمودار', icon: BarChart3 },
] as const

function SampleBadge() {
  return <span className="nh-sample"><Database size={20} /> داده‌های نمونه</span>
}

function SocialNetwork({ counts }: { counts: { label: string; count: number }[] }) {
  const top = counts.slice(0, 8)
  const nodes = top.map((item, index) => {
    const angle = (index / Math.max(top.length, 1)) * Math.PI * 2 - Math.PI / 2
    const radius = 38
    return { ...item, x: 50 + radius * Math.cos(angle), y: 55 + radius * Math.sin(angle) }
  })
  const summary = top.map(({ label, count }) => `${label} ${count.toLocaleString('fa-IR')}`).join('، ')
  return <div className="nh-network" role="img" aria-label={`شبکهٔ خدمات محله بر اساس دادهٔ واقعی اطلس: ${summary}`}>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {nodes.map(({ label, x, y }) => <line key={label} x1="50" y1="55" x2={x} y2={y} />)}
    </svg>
    {nodes.map(({ label, count, x, y }) => <div className="nh-node" key={label} style={{ left: x + '%', top: y + '%' }}>
      <span className="nh-node-count">{count.toLocaleString('fa-IR')}</span>{label}
    </div>)}
    <div className="nh-node nh-node-center"><Building2 size={34} />محله</div>
  </div>
}

function Neighborhood() {
  const [cities, setCities] = useState<City[]>([])
  const [city, setCity] = useState(initial.geography.cityId ?? '')
  const [entries, setEntries] = useState<Entry[]>([])
  const [districtId, setDistrictId] = useState(initial.id)
  const [area, setArea] = useState<District | null>(initial)
  const [cityStatus, setCityStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [entryStatus, setEntryStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [mapError, setMapError] = useState(false)
  const [showLiveMap, setShowLiveMap] = useState(false)
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('map')
  const [interventionStatus, setInterventionStatus] = useState('')
  const [showObsForm, setShowObsForm] = useState(false)
  const [obsNote, setObsNote] = useState('')
  const [obsCategory, setObsCategory] = useState('')
  const [obsStatus, setObsStatus] = useState('')
  const [observations, setObservations] = useState<{ id: string; note: string; category: string | null; createdAt: string }[]>([])
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  function onTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, index: number) {
    let next = -1
    if (event.key === 'ArrowLeft') next = (index + 1) % tabs.length
    else if (event.key === 'ArrowRight') next = (index - 1 + tabs.length) % tabs.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = tabs.length - 1
    if (next < 0) return
    event.preventDefault()
    setTab(tabs[next].id)
    tabRefs.current[next]?.focus()
  }

  useEffect(() => {
    let active = true
    listCities().then((result) => {
      if (!active) return
      setCities(result.filter((item) => item.count > 0).sort((a, b) => a.name.localeCompare(b.name, 'fa')))
      setCityStatus('ready')
    }).catch(() => { if (active) setCityStatus('error') })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!city) return
    let active = true
    listDistricts({ data: city }).then((result) => {
      if (!active) return
      setEntries(result)
      setDistrictId((current) => result.some((item) => item.id === current) ? current : result[0]?.id ?? 0)
      setEntryStatus('ready')
    }).catch(() => { if (active) setEntryStatus('error') })
    return () => { active = false }
  }, [city])

  useEffect(() => {
    if (!districtId) return
    let active = true
    getDistrict({ data: districtId }).then((result) => {
      if (active) setArea(result)
    }).catch(() => { if (active) setMapError(true) })
    return () => { active = false }
  }, [districtId])

  useEffect(() => {
    if (!districtId) return
    let active = true
    listObservations({ data: districtId }).then((result) => {
      if (active) setObservations(result as any)
    }).catch(() => { if (active) setObservations([]) })
    return () => { active = false }
  }, [districtId])

  const places = area?.geography?.places ?? []
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const place of places) counts[place[0]] = (counts[place[0]] ?? 0) + 1
    return Object.entries(counts)
      .map(([kind, count]) => ({ kind: kind as keyof typeof categories, count, label: categories[kind as keyof typeof categories] }))
      .sort((a, b) => b.count - a.count)
  }, [places])
  const totalPlaces = places.length
  const keyServices = useMemo(() => [
    { key: 'health', label: 'درمان و داروخانه', icon: HeartPulse, count: places.filter(p => p[0] === 'health').length },
    { key: 'park', label: 'پارک و باغ', icon: Activity, count: places.filter(p => p[0] === 'park').length },
    { key: 'education', label: 'آموزش', icon: BookOpen, count: places.filter(p => p[0] === 'education').length },
    { key: 'transit', label: 'حمل‌ونقل', icon: MapPin, count: places.filter(p => p[0] === 'transit').length },
    { key: 'market', label: 'فروشگاه و نانوایی', icon: Building2, count: places.filter(p => p[0] === 'market').length },
    { key: 'worship', label: 'عبادتگاه', icon: Landmark, count: places.filter(p => p[0] === 'worship').length },
    { key: 'safety', label: 'پلیس و آتش‌نشانی', icon: AlertTriangle, count: places.filter(p => p[0] === 'safety').length },
    { key: 'food', label: 'غذا و نوشیدنی', icon: Activity, count: places.filter(p => p[0] === 'food').length },
  ], [places])
  const isAbbasabad = city === abbasabad.cityId && districtId === abbasabad.districtId
  const showScenario = isAbbasabad && !showLiveMap
  const cityName = cities.find((item) => item.id === city)?.name
  const districtName = entries.find((item) => item.id === districtId)?.name
  const title = area ? [area.name, area.city].join('، ') : [districtName, cityName].filter(Boolean).join('، ')
  async function createIntervention(categoryLabel: string) {
    if (!area || !districtId) return
    setInterventionStatus('در حال ثبت...')
    try {
      const result = await createNeighborhoodIntervention({
        data: {
          districtId,
          districtName: area.name,
          cityName: area.city,
          title: `شکاف خدمات: ${categoryLabel} در ${area.name}`,
          problem: `در محلهٔ ${area.name} (شهر ${area.city}) خدمت «${categoryLabel}» ثبت نشده یا کم است. نیاز به مداخله.`,
          category: categoryLabel,
          population: area.geography?.population ?? null,
          totalPlaces,
          missingCount: 0,
        },
      })
      setInterventionStatus(result.saved ? `مداخله ثبت شد: ${result.location}` : 'ثبت نشد')
    } catch {
      setInterventionStatus('خطا در ثبت مداخله')
    }
  }
  async function submitObservation() {
    if (!area || !districtId || !obsNote.trim()) return
    setObsStatus('در حال ثبت...')
    try {
      const result = await saveObservation({
        data: {
          districtId,
          districtName: area.name,
          cityName: area.city,
          category: obsCategory,
          note: obsNote.trim(),
        },
      })
      if (result.saved) {
        setObsStatus('ثبت شد')
        setObsNote('')
        setObsCategory('')
        const updated = await listObservations({ data: districtId })
        setObservations(updated as any)
      } else {
        setObsStatus('ثبت نشد')
      }
    } catch {
      setObsStatus('خطا در ثبت')
    }
  }

  return <main className="nh-page" dir="rtl">
    <header className="nh-header">
      <Link to="/" className="nh-brand"><img src="/img/sarzamin/logo.png" alt="" /><span>سرزمین هوشمند من<small>دوقلوی دیجیتال سرزمین</small></span></Link>
      <nav aria-label="ناوبری اصلی">
        <Link to="/">خانه</Link>
        <Link to="/workspace" className="nh-current">کشف و تحلیل</Link>
        <Link to="/nexus" search={{ tab: 4 }}>مشارکت و اقدام</Link>
        <Link to="/atlas" hash="report">دانش و شواهد</Link>
        <Link to="/nexus" search={{ tab: 1 }}>آزمایشگاه پیشرفت</Link>
        <Link to="/nexus" search={{ tab: 0 }}>راهبردیار</Link>
      </nav>
      <div className="nh-tools">
        <details className="nh-location">
          <summary><Search size={19} /> انتخاب شهر و محله</summary>
          <div className="nh-selectors">
        <label>شهر<select value={city} disabled={!cities.length} onChange={(event) => {
          setShowLiveMap(false)
          setCity(event.target.value)
          setEntries([])
          setDistrictId(0)
          setArea(null)
          setEntryStatus('loading')
          setMapError(false)
        }}>
          {!cities.some((item) => item.id === city) && <option value={city}>{initial.city}</option>}
          {cities.map((item) => <option key={item.id} value={item.id}>{[item.name, item.county, item.province].filter(Boolean).join(' · ')}</option>)}
        </select></label>
        <label>محله<select value={districtId} disabled={!entries.length} onChange={(event) => {
          setShowLiveMap(false)
          setDistrictId(Number(event.target.value))
          setArea(null)
          setMapError(false)
        }}>
          {!entries.length && <option value={districtId}>{districtId === initial.id ? initial.name : 'انتخاب محله'}</option>}
          {entries.map((item) => <option key={item.id} value={item.id}>{item.name}{item.region != null ? ' · منطقهٔ ' + item.region.toLocaleString('fa-IR') : ''}</option>)}
        </select></label>
            {(cityStatus === 'error' || entryStatus === 'error') && <p role="status">فهرست اطلس در دسترس نیست.</p>}
          </div>
        </details>
        <details className="nh-notifications">
          <summary aria-label="اعلان‌ها"><Bell size={21} /></summary>
          <p>اعلان تازه‌ای ندارید.</p>
        </details>
        <Link className="nh-access" to="/access"><UserRound size={19} /> ورود / ثبت‌نام</Link>
      </div>
    </header>
    <section className={isAbbasabad ? 'nh-hero nh-hero-abbasabad' : 'nh-hero'}>
      <div><h1>محله‌نگار</h1><p>{isAbbasabad ? 'عباس‌آباد خمین' : title || 'انتخاب محله'}</p></div>
    </section>

    <div className="nh-layout">
      <section className="nh-topic nh-panel">
        <HeartPulse size={36} />
        <h2>موضوع: دسترسی سالمندان به خدمات سلامت</h2>
        <SampleBadge />
      </section>

      <aside className="nh-atlas nh-panel">
        <h2><Layers /> اطلس اجتماعی محله</h2>
        <div className="nh-groups">
          {categoryCounts.length ? categoryCounts.map(({ kind, label, count }) => <details key={kind}>
            <summary><Layers />{label}<span className="nh-count">{count.toLocaleString('fa-IR')}</span><ChevronLeft size={18} /></summary>
            <p>تعداد ثبت‌شده در اطلس: {count.toLocaleString('fa-IR')} نقطه. <small>· دادهٔ واقعی</small></p>
          </details>) : <p className="nh-map-message">دادهٔ خدمات برای این محله ثبت نشده است.</p>}
        </div>
        <button type="button" className="nh-gold" onClick={() => setShowObsForm((v) => !v)}><Pencil /> ثبت مشاهده</button>
        {showObsForm && <form className="nh-obs-form" onSubmit={(e) => { e.preventDefault(); submitObservation() }}>
          <label>دسته<select value={obsCategory} onChange={(e) => setObsCategory(e.target.value)}>
            <option value="">—</option>
            {Object.entries(categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></label>
          <label>مشاهده<textarea value={obsNote} onChange={(e) => setObsNote(e.target.value)} rows={3} required placeholder="شرح مشاهدهٔ محلی..." /></label>
          <button type="submit" className="nh-gold">ثبت</button>
          {obsStatus && <span role="status">{obsStatus}</span>}
        </form>}
        {observations.length > 0 && <details className="nh-obs-list"><summary>مشاهده‌های ثبت‌شده ({observations.length.toLocaleString('fa-IR')})</summary>
          <ul>{observations.map((o) => <li key={o.id}><small>{new Date(o.createdAt).toLocaleString('fa-IR')}</small>{o.category && <em>{categories[o.category as keyof typeof categories]}</em>}<p>{o.note}</p></li>)}</ul>
        </details>}
      </aside>

      <section className="nh-map nh-panel" aria-label="نمای محله">
        <div className="nh-tabs" role="tablist" aria-label="نماهای محله">
          {tabs.map(({ id, title: label, icon: Icon }, index) => <button key={id} type="button" role="tab" id={`nh-tab-${id}`} aria-selected={tab === id} aria-controls={`nh-panel-${id}`} tabIndex={tab === id ? 0 : -1} ref={(el) => { tabRefs.current[index] = el }} onKeyDown={(event) => onTabKeyDown(event, index)} onClick={() => setTab(id)}><Icon size={23} aria-hidden="true" />{label}</button>)}
        </div>
        <div className="nh-tabpanel" role="tabpanel" id={`nh-panel-${tab}`} aria-labelledby={`nh-tab-${tab}`} tabIndex={0}>
        {tab === 'map' && isAbbasabad && <button className="nh-map-switch" type="button" onClick={() => setShowLiveMap(!showLiveMap)}>
          {showScenario ? 'نمای زندهٔ اطلس' : 'نمای نمونهٔ طرح ۰۳'}
        </button>}
        {tab === 'map' && showScenario && <figure className="nh-scenario">
          <img src="/img/sarzamin/abbasabad-scenario.webp" width="876" height="418" alt="تصویر ماهواره‌ای طرح ۰۳ با مرز نمونه، مرکز سلامت، مسجد عباس‌آباد، منزل سالمند و بوستان محله. مسیر نقطه‌چین است و مانع با رنگ قرمز مشخص شده است." />
          <figcaption>تصویر نمونهٔ طرح ۰۳ · مرز، مسیر و مکان‌های سناریو</figcaption>
        </figure>}
        {tab === 'map' && !showScenario && <div className="nh-map-body">
          {area?.geography ? <AtlasMap area={area} highlight="health" /> : <p role="status" className="nh-map-message">{mapError || entryStatus === 'error' ? 'دریافت نقشه از اطلس ممکن نشد.' : entryStatus === 'ready' && !districtId ? 'محله‌ای برای این شهر ثبت نشده است.' : area ? 'مختصات این محله در اطلس ثبت نشده است.' : 'در حال دریافت نقشهٔ محله…'}</p>}
        </div>}
        {tab === 'network' && <div className="nh-network-view"><SampleBadge /><SocialNetwork counts={categoryCounts.map(c => ({ label: c.label, count: c.count }))} /></div>}
        {tab === 'list' && <div className="nh-place-list">
          <h3>مکان‌های ثبت‌شده در اطلس</h3>
          {places.length ? <ul>{places.map(([kind, name, lon, lat], index) => <li key={index}>{name || 'بدون نام'} <small>{categories[kind]}</small><a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`} target="_blank" rel="noreferrer" aria-label={'مشاهدهٔ ' + (name || categories[kind]) + ' روی نقشه'}><MapPin size={17} /></a></li>)}</ul> : <p>مکانی برای نمایش در فهرست موجود نیست.</p>}
        </div>}
        {tab === 'stats' && <div className="nh-stats-view">
          <h3>توزیع خدمات محله</h3>
          {categoryCounts.length ? <div className="nh-chart">
            <div role="img" aria-label={'نمودار ستونی توزیع خدمات محله: ' + categoryCounts.map(c => `${c.label} ${c.count.toLocaleString('fa-IR')}`).join('، ')}>
              <Bar data={{
                labels: categoryCounts.map(c => c.label),
                datasets: [{ label: 'تعداد', data: categoryCounts.map(c => c.count), backgroundColor: '#007681' }]
              }} options={{ responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }} />
            </div>
            <table className="nh-sr">
              <caption>توزیع خدمات محله</caption>
              <thead><tr><th scope="col">خدمت</th><th scope="col">تعداد</th></tr></thead>
              <tbody>{categoryCounts.map(c => <tr key={c.kind}><th scope="row">{c.label}</th><td>{c.count.toLocaleString('fa-IR')}</td></tr>)}</tbody>
            </table>
          </div> : <p>داده‌ای برای نمایش نمودار موجود نیست.</p>}
          <div className="nh-demographics">
            <h3>اطلاعات جمعیتی و هندسی</h3>
            <ul>
              <li>جمعیت برآوردی: {area?.geography?.population != null ? area.geography.population.toLocaleString('fa-IR') : '—'}</li>
              <li>مساحت: {area?.geography?.area != null ? area.geography.area.toLocaleString('fa-IR', { maximumFractionDigits: 2 }) + ' کیلومتر مربع' : '—'}</li>
              <li>منبع هندسه: {area?.geography?.source ?? '—'}</li>
              <li>تعداد نقاط خدمت: {totalPlaces.toLocaleString('fa-IR')}</li>
              {area?.geography?.demographics && Object.entries(area.geography.demographics).map(([k, v]) => v != null ? <li key={k}>{(k in demographicFields ? demographicFields[k as keyof typeof demographicFields] : k)}: {Number(v).toLocaleString('fa-IR')}</li> : null)}
            </ul>
          </div>
          <div className="nh-export-actions">
            <button type="button" onClick={() => { if (area) download(area, reportFor(area, {} as any)) }}><FileSpreadsheet size={18} /> خروجی CSV</button>
            <button type="button" onClick={() => { if (area) geoDownload(area) }}><FileJson size={18} /> خروجی GeoJSON</button>
          </div>
        </div>}
        </div>
      </section>

      <aside className="nh-social nh-panel">
        <h2><Network /> شبکه اجتماعی محله</h2>
        <SocialNetwork counts={categoryCounts.map(c => ({ label: c.label, count: c.count }))} />
        <div className="nh-health">
          <div className="nh-health-title"><Building2 size={27} /><h3>مرکز سلامت</h3><span>نیازمند تأیید</span></div>
          <p>نوع: مرکز خدمات سلامت محله</p>
          <p>گروه هدف: سالمندان و خانواده‌ها</p>
          <small>سناریوی نمونه</small>
          <button type="button" className="nh-gold" disabled title="نیازمند مجوز"><ClipboardCheck size={20} /> بررسی آمادگی</button>
        </div>
      </aside>

      <section className="nh-quality nh-panel">
        <div className="nh-quality-heading"><h2><BarChart3 /> خدمات ثبت‌شده در اطلس</h2><small>{totalPlaces.toLocaleString('fa-IR')} نقطهٔ خدمت</small></div>
        <ul>{keyServices.map(({ key, label, icon: Icon, count }) => <li key={key} className={count === 0 ? 'nh-warning' : ''}><Icon size={29} />{label}<span aria-label={count === 0 ? 'ثبت نشده' : count.toLocaleString('fa-IR') + ' مورد'}>{count === 0 ? '⚠' : count.toLocaleString('fa-IR')}</span>{count === 0 && <button type="button" className="nh-intervention-btn" onClick={() => createIntervention(label)}>ایجاد مداخله</button>}</li>)}</ul>
        {interventionStatus && <p role="status" className="nh-intervention-status">{interventionStatus}</p>}
        <div className="nh-actions">
          <button type="button" className="nh-gold" disabled title="نیازمند مجوز"><FolderPlus size={22} /> ایجاد پرونده</button>
          <button type="button" onClick={() => window.print()}><Printer size={21} /> گزارش چاپی</button>
        </div>
      </section>
    </div>
  </main>
}
