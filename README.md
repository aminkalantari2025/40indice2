# محله‌نما

پلتفرم محله‌نما با React، TypeScript، TanStack Start، Leaflet، Node.js و PostgreSQL اجرا می‌شود.

## اجرای مستقل با Node.js و PostgreSQL

پیش‌نیازها: Node.js 22 یا 24 و PostgreSQL.

```bash
corepack pnpm install
ATLAS_DB_URL=postgres://postgres:password@localhost:5432/atlas corepack pnpm db:migrate
ATLAS_DB_URL=postgres://postgres:password@localhost:5432/atlas corepack pnpm build
ATLAS_DB_URL=postgres://postgres:password@localhost:5432/atlas PORT=3000 corepack pnpm start
```

`DATABASE_URL` نیز به‌جای `ATLAS_DB_URL` پذیرفته می‌شود. مهاجرت‌ها در `db/migrations` قرار دارند و دستور `db:migrate` فقط مهاجرت‌های اجرا نشده را اعمال می‌کند.

## اتصال به Supabase (پلن رایگان)

1. در Supabase یک پروژهٔ رایگان بسازید.
2. در بخش **Connect**، رشتهٔ **Session pooler** (پورت ۵۴۳۲) را همراه رمز پایگاه داده کپی کنید. این رشته روی IPv4 کار می‌کند.
3. آن را در متغیر محیطی `ATLAS_DB_URL` (یا `DATABASE_URL`) قرار دهید. برای میزبان‌های Supabase، برنامه رمزنگاری SSL را خودکار فعال می‌کند.
4. `corepack pnpm db:migrate` را اجرا کنید و برنامه را مثل بخش قبل شروع کنید.

نکته‌ها:

- برای مهاجرت از Transaction pooler (پورت ۶۵۴۳) استفاده نکنید. اسکریپت مهاجرت این حالت را رد می‌کند. از Session pooler یا اتصال مستقیم استفاده کنید.
- رمز پایگاه داده را در فایل‌های پروژه ذخیره نکنید. رشتهٔ اتصال را در Secrets میزبان یا متغیر محیطی بگذارید.
- پلن رایگان Supabase سقف پایگاه دادهٔ ۵۰۰ مگابایت دارد و پروژهٔ غیرفعال پس از یک هفته متوقف می‌شود. دادهٔ این پروژه حدود ۸۰ مگابایت است.
- گواهی پایگاه دادهٔ Supabase به ریشهٔ خصوصی پروژه می‌رسد و Node آن را به‌طور پیش‌فرض نمی‌شناسد. `pg` نسخهٔ ۸٫۲۳ حالت `require` را سخت‌گیرانه بررسی می‌کند؛ بنابراین برنامه برای میزبان Supabase حالت `sslmode=no-verify` را انتخاب می‌کند. این حالت اتصال را رمزنگاری می‌کند ولی هویت سرور را بررسی نمی‌کند. برای بررسی کامل، گواهی ریشه را از **Database Settings** در Supabase دانلود کنید، مسیر آن را با `sslrootcert` به رشتهٔ اتصال اضافه کنید و `sslmode=verify-full` بگذارید.

## اجرای PostgreSQL محلی آزمایشی

```bash
corepack pnpm dev:local
```

این دستور یک PostgreSQL محلی را در `.local` راه‌اندازی می‌کند، داده‌های اطلس را بارگذاری می‌کند و سرور توسعه را روی پورت ۳۰۰۰ اجرا می‌کند.

در مسیر `/neighborhood`، فهرست شهرها و محله‌ها، نقشهٔ زندهٔ OpenStreetMap، فهرست مکان‌ها و شاخص‌های کیفیت نمایش داده می‌شوند. داده‌های این نسخه نمونه‌اند و برای تصمیم رسمی کافی نیستند.

پژوهش آنلاین به `TAVILY_API_KEY` و `FIRECRAWL_API_KEY` نیاز دارد.

داده‌ها از OpenStreetMap (Geofabrik، ۱۷ دسامبر ۲۰۲۶، ODbL)، WorldPop 2025 R2025A، FarhadMZ/iran-geo-database (MIT)، sajaddp/list-of-cities-in-Iran (GPLv3) و GeoNames (CC BY 4.0) استخراج شدند. مکان‌های خام حجیم در پروژه نگهداری نمی‌شوند.
