import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, BookOpen, Building2, ClipboardList, Database, Eye, FlaskConical, LockKeyhole, Map, Settings, ShieldCheck, UsersRound } from 'lucide-react'

const paths = [
  { id: 'access', title: 'حساب و دسترسی', icon: LockKeyhole, desc: 'وضعیت هویت، نقش‌ها، محدودهٔ داده و حریم خصوصی را در نمای فقط‌خواندنی ببینید.', to: '/access' },
  { id: 'discovery', title: 'کشف و شناخت', icon: Eye, desc: 'محله، روستا، شهر، سرمایه‌ها و نظام‌های عملکردی را در داده‌های اطلس ببینید.', to: '/atlas' },
  { id: 'participation', title: 'مشارکت و اقدام', icon: UsersRound, desc: 'پیمایش، چرخهٔ اقدام، پیشنهاد و یادگیری را در محیط هم‌میدان و نکسوس دنبال کنید.', to: '/nexus' },
  { id: 'evidence', title: 'دانش و شواهد', icon: BookOpen, desc: 'شاخص‌ها، دادهٔ مکانی، منابع و شواهد موجود را در اطلس بررسی کنید.', to: '/atlas' },
  { id: 'admin', title: 'مدیریت سامانه', icon: Settings, desc: 'وضعیت کاربران و نقش‌ها، انتقال داده، صف آفلاین و تاریخچه را بدون امکان تغییر مرور کنید.', to: '/admin' },
]
const screens = [
  ['شناخت محله', 'محله‌نگار', '/neighborhood'], ['شناخت روستا', 'روستانگار', '/atlas'], ['شناخت شهر', 'شهرنگار', '/atlas'],
  ['اطلس سرمایه‌ها', 'هشت سرمایه', '/atlas'], ['شبکه خلق ارزش', 'گردش سرمایه', '/nexus'], ['نظام‌های عملکردی', 'وابستگی و تاب‌آوری', '/nexus'],
  ['میدان مسئله', 'تعریف و تحلیل مسئله', '/nexus'], ['اطلس دانش و شواهد', 'شاخص و دادهٔ مکانی', '/atlas'], ['هم‌میدان', 'پیمایش و مشارکت', '/nexus'],
  ['آزمایشگاه پیشرفت', 'سناریو و فرضیه', '/nexus'], ['راهبردیار', 'گزینه و تصمیم', '/nexus'], ['پیگیری و یادگیری', 'حافظه و اقدام', '/nexus'],
  ['پایش و داوری', 'گلوگاه و کیفیت داده', '/nexus'], ['مدیریت سامانه', 'وضعیت کنترل‌های مدیریتی', '/admin'],
] as const

export function SarzaminWorkspace() {
  const [active, setActive] = useState('discovery')
  const selected = paths.find(path => path.id === active) ?? paths[1]
  return <main className="sw-page" dir="rtl">
    <header className="sw-header"><Link to="/" className="sw-brand"><ArrowRight size={19}/> سرزمین هوشمند من</Link><span>مسیرهای اصلی · مرور صفحه‌های ۰۲ تا ۱۶</span></header>
    <section className="sw-intro"><span>راهنمای سرزمین</span><h1>از شناخت قلمرو تا اقدام جمعی</h1><p>هر مسیر، صفحهٔ مرجع مرتبط را به قابلیت‌های موجود وصل می‌کند. داده‌های اطلس از پایگاه داده خوانده می‌شوند؛ قابلیت‌هایی که نیازمند هویت یا مجوزند، صریحاً مشخص شده‌اند.</p></section>
    <nav className="sw-paths" aria-label="مسیرهای اصلی">{paths.map(({id,title,icon:Icon})=><button key={id} className={active===id?'active':''} onClick={()=>setActive(id)}><Icon size={19}/>{title}</button>)}</nav>
    <section className="sw-feature"><div><span>مسیر انتخاب‌شده</span><h2>{selected.title}</h2><p>{selected.desc}</p></div>
      {selected.to==='/atlas'&&<Link to="/atlas"><Map size={18}/> بازکردن اطلس</Link>}
      {selected.to==='/nexus'&&<Link to="/nexus" search={{tab:4}}><ClipboardList size={18}/> رفتن به مشارکت و اقدام</Link>}
      {selected.id==='evidence'&&<Link to="/atlas" hash="report"><Database size={18}/> دیدن شاخص‌ها و شواهد</Link>}
      {selected.id==='access'&&<Link to="/access"><ShieldCheck size={18}/> دیدن وضعیت حساب و دسترسی</Link>}
      {selected.id==='admin'&&<Link to="/admin"><Settings size={18}/> دیدن نمای مدیریت سامانه</Link>}
    </section>
    <section className="sw-screen-list"><div className="sw-section-head"><div><span>صفحه‌های مرجع</span><h2>قابلیت‌های موجود و مسیرهای مرتبط</h2></div><FlaskConical size={24}/></div><div className="sw-grid">{screens.map(([title,detail,to])=><article key={title}><Building2 size={18}/><h3>{title}</h3><p>{detail}</p>{to==='/neighborhood'?<Link to="/neighborhood">محله‌نگار ←</Link>:to==='/atlas'?<Link to="/atlas">اطلس ←</Link>:to==='/nexus'?<Link to="/nexus">نکسوس ←</Link>:<small><Settings size={14}/> هنوز پیاده‌سازی نشده</small>}</article>)}</div></section>
    <footer className="sw-footer"><Link to="/">خانه</Link><Link to="/atlas">اطلس</Link><Link to="/nexus">نکسوس</Link><span>ورود امن و مدیریت نقش‌ها نیازمند پیکربندی سامانهٔ هویت است.</span></footer>
  </main>
}
