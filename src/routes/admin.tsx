import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, Clock3, Database, FileClock, LockKeyhole, ShieldCheck, Upload } from 'lucide-react'

export const Route = createFileRoute('/admin')({ component: AdminPage })

const controls = [
  { title: 'کاربران و نقش‌ها', detail: 'فهرست کاربر، انتساب نقش و لغو دسترسی', icon: ShieldCheck, state: 'سامانهٔ هویت پیکربندی نشده' },
  { title: 'ورود و خروج داده', detail: 'دریافت، اعتبارسنجی و انتشار بسته‌های داده', icon: Upload, state: 'انتقال داده و تأیید مدیر فعال نیست' },
  { title: 'صف آفلاین', detail: 'درخواست‌های همگام‌سازی‌نشده و تعارض‌ها', icon: Database, state: 'صف آفلاین پیکربندی نشده' },
  { title: 'تاریخچهٔ تغییرات', detail: 'ردیابی تغییر، عامل و زمان ثبت', icon: FileClock, state: 'ثبت وقایع مدیریتی فعال نیست' },
]

function AdminPage() {
  return <main className="sw-page" dir="rtl">
    <header className="sw-header"><Link to="/workspace" className="sw-brand"><ArrowRight size={19}/> بازگشت به مسیرهای سرزمین</Link><span>مدیریت سامانه · نمای فقط‌خواندنی</span></header>
    <section className="sw-intro"><span>صفحهٔ مدیریت · مرجع ۱۶</span><h1>وضعیت ادارهٔ سامانه</h1><p>این نما دامنهٔ کنترل‌های مدیریتی موردنیاز را مشخص می‌کند. هیچ تغییر داده، انتساب نقش، انتشار یا اقدام مدیریتی از این صفحه انجام نمی‌شود.</p></section>
    <aside className="sw-readonly"><LockKeyhole size={20}/><div><strong>حالت محافظت‌شده: فقط مشاهده</strong><p>هیچ مدیر احرازشده یا مجوز نقش‌محور در این نسخه وجود ندارد. دکمه‌های نوشتن و اعمال تغییر عمداً ارائه نشده‌اند.</p></div></aside>
    <section className="sw-admin-grid" aria-label="کنترل‌های مدیریتی">
      {controls.map(({title,detail,icon:Icon,state})=><article className="sw-admin-card" key={title}><div className="sw-admin-top"><Icon size={22}/><span>غیرفعال</span></div><h2>{title}</h2><p>{detail}</p><div className="sw-admin-state"><Clock3 size={15}/>{state}</div></article>)}
    </section>
    <section className="sw-admin-note"><h2>پیش‌نیازهای فعال‌سازی</h2><ul><li>اتصال و پیکربندی سامانهٔ هویت</li><li>تعریف نقش‌ها و مجوزهای محدود به قلمرو</li><li>ذخیره‌سازی امن، ثبت تاریخچه و مسیر تأیید تغییرات</li></ul></section>
    <footer className="sw-footer"><Link to="/">خانه</Link><Link to="/workspace">همهٔ مسیرها</Link><Link to="/access">وضعیت دسترسی</Link></footer>
  </main>
}
