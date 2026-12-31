import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Accessibility, Activity, AlertTriangle, BarChart3, Bell, BookOpen, Building2, ChevronLeft, ClipboardCheck, Database, FolderPlus, HandHeart, HeartPulse, IdCard, Landmark, Layers, List, MapPin, Network, Pencil, Printer, Search, Settings, Star, UserRound, UsersRound } from 'lucide-react'
import { AtlasMap } from '../components/AtlasMap'
import { getDistrict, listCities, listDistricts } from '../lib/atlas.functions'
import { initial } from '../lib/initial'
import { categories, type City, type District, type Entry } from '../lib/indicators'
import './neighborhood.css'

export const Route = createFileRoute('/neighborhood')({
  head: () => ({ meta: [{ title: 'محله‌نگار | سرزمین هوشمند من' }] }),
  component: Neighborhood,
})

const abbasabad = { cityId: '1000004001105', districtId: 9914 }

const groups = [
  { title: 'شناسنامه تشکل‌ها', icon: IdCard, detail: 'شورای محله و خیریهٔ محلی' },
  { title: 'هسته‌های فعال', icon: UsersRound, detail: 'گروه داوطلبان سلامت سالمندان' },
  { title: 'ظرفیت‌های راکد', icon: Settings, detail: 'فضای پیشنهادی برای نشست‌های محله' },
  { title: 'روابط و وابستگی‌ها', icon: Network, detail: 'همکاری مرکز سلامت با شورای محله' },
  { title: 'خلأهای محله', icon: AlertTriangle, detail: 'نیاز به بررسی مسیر پیاده تا مرکز سلامت' },
]

const actors = [
  { title: 'شورای محله', icon: UsersRound, x: 50, y: 15 },
  { title: 'خیریه محلی', icon: HandHeart, x: 80, y: 27 },
  { title: 'مدرسه محله', icon: BookOpen, x: 88, y: 57 },
  { title: 'مسجد محله', icon: Landmark, x: 75, y: 84 },
  { title: 'کانون بازنشستگان', icon: Accessibility, x: 25, y: 84 },
  { title: 'شهرداری', icon: Building2, x: 12, y: 57 },
  { title: 'خانه سالمندان', icon: UsersRound, x: 20, y: 27 },
]

const quality = [
  { title: 'ظرفیت', icon: Layers },
  { title: 'دسترسی', icon: MapPin, warning: true },
  { title: 'قابلیت استفاده', icon: Accessibility },
  { title: 'تجربه', icon: Star },
  { title: 'پیامد', icon: Activity },
]

const tabs = [
  { id: 'map', title: 'نقشه محله', icon: MapPin },
  { id: 'network', title: 'شبکه روابط', icon: Network },
  { id: 'list', title: 'فهرست', icon: List },
] as const

function SampleBadge() {
  return <span className="nh-sample"><Database size={20} /> داده‌های نمونه</span>
}

function SocialNetwork() {
  return <div className="nh-network" role="img" aria-label="شبکهٔ نمونهٔ مرکز سلامت با شورای محله، خیریه، مدرسه، مسجد، کانون بازنشستگان، شهرداری و خانهٔ سالمندان">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {actors.map(({ title, x, y }) => <line key={title} x1="50" y1="55" x2={x} y2={y} />)}
    </svg>
    {actors.map(({ title, icon: Icon, x, y }) => <div className="nh-node" key={title} style={{ left: x + '%', top: y + '%' }}>
      <Icon size={26} />{title}
    </div>)}
    <div className="nh-node nh-node-center"><Building2 size={34} />مرکز سلامت</div>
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

  const isAbbasabad = city === abbasabad.cityId && districtId === abbasabad.districtId
  const showScenario = isAbbasabad && !showLiveMap
  const places = area?.geography?.places ?? []
  const cityName = cities.find((item) => item.id === city)?.name
  const districtName = entries.find((item) => item.id === districtId)?.name
  const title = area ? [area.name, area.city].join('، ') : [districtName, cityName].filter(Boolean).join('، ')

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
          {groups.map(({ title: name, icon: Icon, detail }) => <details key={name}>
            <summary><Icon />{name}<ChevronLeft size={18} /></summary>
            <p>{detail} <small>· نمونه</small></p>
          </details>)}
        </div>
        <button type="button" className="nh-gold" disabled title="نیازمند مجوز"><Pencil /> ثبت مشاهده</button>
      </aside>

      <section className="nh-map nh-panel" aria-label="نمای محله">
        <div className="nh-tabs" aria-label="نماهای محله">
          {tabs.map(({ id, title: label, icon: Icon }) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}><Icon size={23} />{label}</button>)}
        </div>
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
        {tab === 'network' && <div className="nh-network-view"><SampleBadge /><SocialNetwork /></div>}
        {tab === 'list' && <div className="nh-place-list">
          <h3>مکان‌های ثبت‌شده در اطلس</h3>
          {places.length ? <ul>{places.map(([kind, name, lon, lat], index) => <li key={index}>{name || 'بدون نام'} <small>{categories[kind]}</small><a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`} target="_blank" rel="noreferrer" aria-label={'مشاهدهٔ ' + (name || categories[kind]) + ' روی نقشه'}><MapPin size={17} /></a></li>)}</ul> : <p>مکانی برای نمایش در فهرست موجود نیست.</p>}
        </div>}
      </section>

      <aside className="nh-social nh-panel">
        <h2><Network /> شبکه اجتماعی محله</h2>
        <SocialNetwork />
        <div className="nh-health">
          <div className="nh-health-title"><Building2 size={27} /><h3>مرکز سلامت</h3><span>نیازمند تأیید</span></div>
          <p>نوع: مرکز خدمات سلامت محله</p>
          <p>گروه هدف: سالمندان و خانواده‌ها</p>
          <small>سناریوی نمونه</small>
          <button type="button" className="nh-gold" disabled title="نیازمند مجوز"><ClipboardCheck size={20} /> بررسی آمادگی</button>
        </div>
      </aside>

      <section className="nh-quality nh-panel">
        <div className="nh-quality-heading"><h2><BarChart3 /> کیفیت دسترسی</h2><small>ارزیابی نمونه</small></div>
        <ul>{quality.map(({ title: name, icon: Icon, warning }) => <li key={name} className={warning ? 'nh-warning' : ''}><Icon size={29} />{name}<span aria-label={warning ? 'نیازمند بررسی' : 'مطلوب'}>{warning ? '⚠' : '✓'}</span></li>)}</ul>
        <div className="nh-actions">
          <button type="button" className="nh-gold" disabled title="نیازمند مجوز"><FolderPlus size={22} /> ایجاد پرونده</button>
          <button type="button" onClick={() => window.print()}><Printer size={21} /> گزارش چاپی</button>
        </div>
      </section>
    </div>
  </main>
}
