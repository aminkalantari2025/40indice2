import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  Bell, BicepsFlexed, Binoculars, BookOpen, Building2, ChevronDown, ChevronLeft, ClipboardCheck, Compass, Cpu,
  FlaskConical, GraduationCap, HeartHandshake, House, Landmark, Layers, Leaf, Lightbulb, MapPinned, RefreshCw,
  Rocket, Search, Settings, Share2, Target, TrendingUp, UserRound, UsersRound, X, type LucideIcon,
} from 'lucide-react'
import { listCities } from '../lib/atlas.functions'
import { normalize, type City } from '../lib/indicators'
import { cleanCityId } from '../lib/cityId'

type EntryKey = 'need' | 'can' | 'offer' | 'join'
type EntryDef = { key: EntryKey; label: string; hint: string; icon: LucideIcon; tone: 'gold' | 'mint' }

const journey: { label: string; icon: LucideIcon }[] = [
  { label: 'ببین', icon: Binoculars },
  { label: 'بفهم', icon: Lightbulb },
  { label: 'همراه شو', icon: UsersRound },
  { label: 'اقدام کن', icon: Rocket },
  { label: 'یاد بگیر', icon: GraduationCap },
]

const cycle: { label: string; icon: LucideIcon; tone: 'gold' | 'dark'; tab: number }[] = [
  { label: 'شناخت', icon: Binoculars, tone: 'dark', tab: 1 },
  { label: 'تشخیص', icon: Target, tone: 'gold', tab: 0 },
  { label: 'امکان', icon: Layers, tone: 'gold', tab: 2 },
  { label: 'اقدام', icon: Rocket, tone: 'gold', tab: 2 },
  { label: 'یادگیری', icon: GraduationCap, tone: 'dark', tab: 3 },
]

const cardsRight: { label: string; icon: LucideIcon }[] = [
  { label: 'محله‌نگار', icon: MapPinned },
  { label: 'روستانگار', icon: House },
  { label: 'شهرنگار', icon: Building2 },
]

const cardsLeft: { label: string; icon: LucideIcon; tab: number }[] = [
  { label: 'هم‌میدان', icon: UsersRound, tab: 4 },
  { label: 'راهبردیار', icon: Compass, tab: 0 },
  { label: 'آزمایشگاه پیشرفت', icon: FlaskConical, tab: 1 },
]

const capitals: { label: string; icon: LucideIcon }[] = [
  { label: 'انسانی', icon: UsersRound },
  { label: 'اجتماعی', icon: HeartHandshake },
  { label: 'فرهنگی', icon: BookOpen },
  { label: 'نهادی', icon: Landmark },
  { label: 'اقتصادی', icon: TrendingUp },
  { label: 'فناوری', icon: Cpu },
  { label: 'طبیعی', icon: Leaf },
  { label: 'کالبدی', icon: Building2 },
]

const entries: EntryDef[] = [
  { key: 'need', label: 'نیاز دارم', hint: 'نیاز محله یا قلمرو خود را ثبت کنید تا در اطلس شواهد بررسی شود.', icon: ClipboardCheck, tone: 'gold' },
  { key: 'can', label: 'می‌توانم', hint: 'ظرفیت، مهارت یا منبعی که می‌توانید در اختیار بگذارید.', icon: BicepsFlexed, tone: 'mint' },
  { key: 'offer', label: 'پیشنهاد دارم', hint: 'پیشنهاد یا راه‌حل محلی خود را برای بررسی ثبت کنید.', icon: Lightbulb, tone: 'mint' },
  { key: 'join', label: 'همراه می‌شوم', hint: 'برای همراهی در پیمایش، اعتبارسنجی یا اجرای اقدام اعلام آمادگی کنید.', icon: UsersRound, tone: 'mint' },
]

function ModuleCard({ label, icon: Icon, to, tab }: { label: string; icon: LucideIcon; to: '/atlas' | '/nexus'; tab?: number }) {
  const inner = <><Icon /><span>{label}</span><ChevronLeft className="sz-chev" /></>
  return to === '/nexus'
    ? <Link to="/nexus" search={{ tab }} className="sz-card">{inner}</Link>
    : <Link to="/atlas" className="sz-card">{inner}</Link>
}

export function SarzaminHome() {
  const navigate = useNavigate()
  const [cities, setCities] = useState<City[]>([])
  const [citiesState, setCitiesState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [realmQuery, setRealmQuery] = useState('')
  const [pop, setPop] = useState<'realm' | 'bell' | 'login' | null>(null)
  const [entry, setEntry] = useState<EntryDef | null>(null)
  const [entryText, setEntryText] = useState('')
  const [entryDone, setEntryDone] = useState(false)

  function ensureCities() {
    if (citiesState !== 'idle') return
    setCitiesState('loading')
    listCities()
      .then((list) => { setCities(list); setCitiesState('ready') })
      .catch(() => setCitiesState('error'))
  }

  useEffect(() => {
    if (!entry) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setEntry(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [entry])

  const term = normalize(query)
  const matches = useMemo(() => {
    if (!term) return cities.slice(0, 6)
    return cities
      .filter((city) => normalize(city.name).includes(term) || normalize(city.province).includes(term))
      .slice(0, 7)
  }, [cities, term])

  function goCity(id: string) {
    setSearchOpen(false)
    setPop(null)
    navigate({ to: '/atlas', search: { city: cleanCityId(id) } })
  }

  function submitEntry(event: FormEvent) {
    event.preventDefault()
    if (!entry || !entryText.trim()) return
    try {
      const raw = localStorage.getItem('sarzamin-entries')
      const parsed: unknown = raw ? JSON.parse(raw) : []
      const list = Array.isArray(parsed) ? parsed : []
      list.push({ kind: entry.key, text: entryText.trim(), at: new Date().toISOString() })
      localStorage.setItem('sarzamin-entries', JSON.stringify(list))
    } catch { /* local storage is optional */ }
    setEntryText('')
    setEntryDone(true)
  }

  return (
    <div className="sz-page">
      <header className="sz-nav">
        <div className="sz-nav-in">
          <Link to="/" className="sz-brand">
            <img src="/img/sarzamin/logo.png" alt="" />
            <span className="sz-brand-text"><strong>سرزمین هوشمند من</strong><small>دوقلوی دیجیتال سرزمین</small></span>
          </Link>
          <nav className="sz-links" aria-label="پیوندهای اصلی">
            <Link to="/" className="current">خانه</Link>
            <Link to="/atlas">کشف و تحلیل</Link>
            <Link to="/nexus" search={{ tab: 4 }}>مشارکت و اقدام</Link>
            <Link to="/atlas" hash="report">دانش و شواهد</Link>
            <Link to="/nexus" search={{ tab: 1 }}>آزمایشگاه پیشرفت</Link>
            <Link to="/nexus" search={{ tab: 0 }}>راهبردیار</Link>
            <Link to="/workspace">مسیرهای سرزمین</Link>
            <Link to="/access">حساب و دسترسی</Link>
            <Link to="/admin">مدیریت سامانه</Link>
          </nav>
          <div className="sz-tools">
            <div className="sz-search" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setSearchOpen(false) }}>
              <Search size={18} aria-hidden="true" />
              <input
                aria-label="جستجو در سرزمین"
                placeholder="جستجو در سرزمین ..."
                value={query}
                onFocus={() => { ensureCities(); setSearchOpen(true); setPop(null) }}
                onChange={(event) => { setQuery(event.target.value); setSearchOpen(true) }}
                onKeyDown={(event) => { if (event.key === 'Enter' && matches[0]) goCity(matches[0].id) }}
              />
              {searchOpen && <div className="sz-drop">
                {citiesState === 'loading' && <p className="sz-drop-note">در حال دریافت فهرست شهرها…</p>}
                {citiesState === 'error' && <p className="sz-drop-note">فهرست شهرها در دسترس نیست. <Link to="/atlas">جست‌وجو در اطلس</Link></p>}
                {citiesState === 'ready' && !matches.length && <p className="sz-drop-note">شهری با این نام پیدا نشد. <Link to="/atlas">جست‌وجو در اطلس</Link></p>}
                {matches.map((city) => (
                  <button type="button" key={city.id} onMouseDown={(event) => event.preventDefault()} onClick={() => goCity(city.id)}>
                    <span>{city.name}</span><small>{city.province}</small>
                  </button>
                ))}
              </div>}
            </div>
            <div className="sz-tool-wrap" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setPop(null) }}>
              <button type="button" className="sz-icon-btn" aria-label="اعلان‌ها" aria-expanded={pop === 'bell'} onClick={() => setPop(pop === 'bell' ? null : 'bell')}>
                <Bell size={22} />
              </button>
              {pop === 'bell' && <div className="sz-pop">اعلان تازه‌ای ندارید.</div>}
            </div>
            <div className="sz-tool-wrap" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setPop(null) }}>
              <button type="button" className="sz-login" aria-expanded={pop === 'login'} onClick={() => setPop(pop === 'login' ? null : 'login')}>
                <UserRound size={21} />ورود / ثبت‌نام
              </button>
              {pop === 'login' && <div className="sz-pop">
                ورود و نقش‌ها در این نسخه فعال نیست. برای دیدن داده‌ها به اطلس محله‌ها بروید.
                <Link to="/atlas" className="sz-pop-link">رفتن به اطلس محله‌ها</Link>
              </div>}
            </div>
          </div>
        </div>
      </header>

      <section className="sz-hero">
        <div className="sz-hero-inner">
          <h1>سرزمین هوشمند من
            <svg className="sz-swoosh" viewBox="0 0 150 26" aria-hidden="true"><path d="M4 21C44 17 92 11 146 3" /></svg>
          </h1>
          <p>دوقلوی دیجیتال سرزمین برای فهم جمعی، عاملیت و ساخت آینده</p>
          <Link to="/atlas" className="sz-cta"><Layers size={20} />داده‌های نمونه</Link>
        </div>
      </section>

      <main className="sz-main">
        <img className="sz-skyline" src="/img/sarzamin/skyline.webp" alt="" aria-hidden="true" />
        <div className="sz-stage">
          <aside className="sz-panel sz-cycle" aria-label="چرخه تحول">
            <div className="sz-cycle-head">
              <RefreshCw size={27} className="sz-cycle-refresh" aria-hidden="true" />
              <h2>چرخه تحول</h2>
            </div>
            <div className="sz-cycle-list">
              {cycle.map(({ label, icon: Icon, tone, tab }) => (
                <div className="sz-cycle-row" key={label}>
                  <span className="sz-node" aria-hidden="true" />
                  <Link to="/nexus" search={{ tab }} className="sz-cycle-card">
                    <Icon className={tone === 'gold' ? 'gold' : 'dark'} /><span>{label}</span>
                  </Link>
                </div>
              ))}
            </div>
          </aside>

          <section className="sz-center">
            <div className="sz-journey" aria-label="مسیر پنج‌گام">
              {journey.map(({ label, icon: Icon }, index) => (
                <span className="sz-journey-item" key={label}>
                  <span className="sz-pill"><Icon />{label}</span>
                  {index < journey.length - 1 && <ChevronLeft className="sz-sep" aria-hidden="true" />}
                </span>
              ))}
            </div>
            <div className="sz-modules">
              <div className="sz-cards">
                {cardsRight.map(({ label, icon }) => <ModuleCard key={label} label={label} icon={icon} to="/atlas" />)}
              </div>
              <div className="sz-map">
                <img src="/img/sarzamin/iran-map.webp" alt="نقشه سه‌بعدی ایران با لایه‌های داده و شبکهٔ پیوندها" />
              </div>
              <div className="sz-cards">
                {cardsLeft.map(({ label, icon, tab }) => <ModuleCard key={label} label={label} icon={icon} to="/nexus" tab={tab} />)}
              </div>
            </div>
          </section>

          <aside className="sz-panel sz-realm" aria-label="قلمرو من">
            <div className="sz-realm-head">
              <span className="sz-dot" aria-hidden="true" />
              <h2>قلمرو من</h2>
            </div>
            <img className="sz-realm-map" src="/img/sarzamin/realm-map.webp" alt="نقشهٔ ایران با نشان محدودهٔ انتخاب‌شده" />
            <div className="sz-picker" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setPop(null) }}>
              <button type="button" className="sz-realm-btn sz-pick" aria-expanded={pop === 'realm'} onClick={() => { ensureCities(); setRealmQuery(''); setPop(pop === 'realm' ? null : 'realm') }}>
                <span>انتخاب محدوده</span><ChevronDown />
              </button>
              {pop === 'realm' && <div className="sz-realm-drop">
                <input aria-label="جست‌وجوی شهر" placeholder="نام شهر یا استان…" value={realmQuery} onChange={(event) => setRealmQuery(event.target.value)} />
                {citiesState === 'loading' && <p className="sz-drop-note">در حال دریافت فهرست شهرها…</p>}
                {citiesState === 'error' && <p className="sz-drop-note">فهرست شهرها در دسترس نیست. <Link to="/atlas">رفتن به اطلس</Link></p>}
                {cities.filter((city) => !realmQuery.trim() || normalize(city.name).includes(normalize(realmQuery)) || normalize(city.province).includes(normalize(realmQuery))).map((city) => (
                  <button type="button" key={city.id} onClick={() => goCity(city.id)}>
                    <span>{city.name}</span><small>{city.province}</small>
                  </button>
                ))}
              </div>}
            </div>
            <Link to="/atlas" className="sz-realm-btn"><Layers />اطلس شواهد</Link>
            <Link to="/nexus" search={{ tab: 6 }} className="sz-realm-btn"><Share2 />شبکه خلق ارزش</Link>
            <Link to="/nexus" search={{ tab: 0 }} className="sz-realm-btn"><Settings />نظام‌های عملکردی</Link>
            <svg className="sz-spark" viewBox="0 0 240 44" preserveAspectRatio="none" aria-hidden="true">
              <path d="M2 30C20 22 32 18 48 26C60 32 68 32 78 18C86 8 96 8 106 20C114 30 122 36 134 32C150 26 158 14 172 12C184 10 196 22 208 20C220 18 228 12 238 14" />
              <g><circle cx="48" cy="26" r="3" /><circle cx="78" cy="18" r="3.4" /><circle cx="134" cy="32" r="3.4" /><circle cx="172" cy="12" r="3.4" /><circle cx="208" cy="20" r="3" /></g>
            </svg>
          </aside>
        </div>

        <section className="sz-capitals" aria-label="هشت سرمایه">
          <div className="sz-cap-head">
            <Layers size={26} aria-hidden="true" />
            <h2>هشت سرمایه</h2>
          </div>
          <span className="sz-cap-divider" aria-hidden="true" />
          <div className="sz-cap-grid">
            {capitals.map(({ label, icon: Icon }) => (
              <Link to="/atlas" hash="report" className="sz-cap-tile" key={label}><Icon /><span>{label}</span></Link>
            ))}
          </div>
        </section>

        <section className="sz-entries" aria-label="چهار ورودی">
          {entries.map((item) => (
            <button type="button" key={item.key} className={`sz-entry ${item.tone}`} onClick={() => { setEntry(item); setEntryText(''); setEntryDone(false) }}>
              <item.icon /><span>{item.label}</span><ChevronLeft className="sz-chev" aria-hidden="true" />
            </button>
          ))}
        </section>
      </main>

      {entry && (
        <div className="sz-modal" role="dialog" aria-modal="true" aria-label={entry.label} onClick={(event) => { if (event.currentTarget === event.target) setEntry(null) }}>
          <div className="sz-modal-box">
            <div className="sz-modal-head">
              <entry.icon />
              <h2>{entry.label}</h2>
              <button type="button" className="sz-modal-close" aria-label="بستن" onClick={() => setEntry(null)}><X size={19} /></button>
            </div>
            <p>{entry.hint}</p>
            {entryDone
              ? <p className="sz-modal-done">درخواست شما در این مرورگر ثبت شد.</p>
              : <form onSubmit={submitEntry} className="sz-entry-form">
                <textarea aria-label={entry.label} placeholder="توضیح خود را بنویسید…" value={entryText} onChange={(event) => setEntryText(event.target.value)} required />
                <div className="sz-modal-actions">
                  <button type="submit" className="sz-btn primary">ثبت</button>
                  <button type="button" className="sz-btn ghost" onClick={() => setEntry(null)}>بستن</button>
                </div>
              </form>}
            {entryDone && <div className="sz-modal-actions"><button type="button" className="sz-btn ghost" onClick={() => setEntry(null)}>بستن</button></div>}
          </div>
        </div>
      )}
    </div>
  )
}
