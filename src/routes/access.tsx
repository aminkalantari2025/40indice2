import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, Eye, Fingerprint, LockKeyhole, ShieldCheck, UserRoundCheck } from 'lucide-react'

export const Route = createFileRoute('/access')({ component: AccessPage })

function AccessPage() {
  return <main className="sw-page" dir="rtl">
    <header className="sw-header"><Link to="/workspace" className="sw-brand"><ArrowRight size={19}/> بازگشت به مسیرهای سرزمین</Link><span>حساب و دسترسی · نمای فقط‌خواندنی</span></header>
    <section className="sw-intro"><span>صفحهٔ دسترسی · مرجع ۰۲</span><h1>هویت و دسترسی به قلمرو</h1><p>این صفحه وضعیت و محدودهٔ دادهٔ قابل مشاهده را روشن می‌کند. چون سامانهٔ هویت و نقش‌ها پیکربندی نشده، هیچ ورود، رضایت یا تغییر دسترسی انجام نمی‌شود.</p></section>
    <section className="sw-detail-grid" aria-label="وضعیت دسترسی">
      <article className="sw-detail-card"><span className="sw-detail-icon"><Fingerprint size={23}/></span><div><h2>هویت کاربر</h2><p>حسابی به این نشست متصل نیست؛ ورود و ثبت‌نام در دسترس نیست.</p><b className="sw-status">غیرفعال · بدون احراز هویت</b></div></article>
      <article className="sw-detail-card"><span className="sw-detail-icon"><UserRoundCheck size={23}/></span><div><h2>نقش و مجوز</h2><p>نقش‌های شهروند، تسهیل‌گر و مدیر تعریف یا بررسی نمی‌شوند.</p><b className="sw-status">غیرفعال · بدون کنترل نقش</b></div></article>
      <article className="sw-detail-card"><span className="sw-detail-icon"><Eye size={23}/></span><div><h2>داده‌های قابل مشاهده</h2><p>داده‌های عمومی موجود در اطلس برای مرور قابل دسترسی‌اند و به این نشست نسبت داده نمی‌شوند.</p><Link to="/atlas">مرور اطلس ←</Link></div></article>
      <article className="sw-detail-card"><span className="sw-detail-icon"><ShieldCheck size={23}/></span><div><h2>رضایت و حریم خصوصی</h2><p>ثبت رضایت، ترجیح حریم خصوصی و سابقهٔ دسترسی فعال نیست. از وارد کردن اطلاعات حساس خودداری کنید.</p><b className="sw-status">فقط اطلاعات عمومی</b></div></article>
    </section>
    <aside className="sw-readonly"><LockKeyhole size={20}/><div><strong>اقدام‌های محافظت‌شده قفل هستند</strong><p>برای فعال‌سازی امن این قابلیت‌ها، سامانه به ارائه‌دهندهٔ هویت، سیاست‌های نقش‌محور و ذخیره‌سازی رضایت نیاز دارد. این پیش‌نمایش هیچ دسترسی یا هویتی ایجاد نمی‌کند.</p></div></aside>
    <footer className="sw-footer"><Link to="/">خانه</Link><Link to="/workspace">همهٔ مسیرها</Link><Link to="/admin">وضعیت مدیریت</Link></footer>
  </main>
}
