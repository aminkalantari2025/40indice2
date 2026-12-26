import { useState } from 'react'
import { BookOpen, Search } from 'lucide-react'
import { number, type Area } from '../lib/indicators'
import type { NexusResult } from '../lib/nexus/bridge'
import { rankLessons, type LearningRecord, type MemoryMatch } from '../lib/nexus/memory'
import type { MemoryRun } from '../lib/nexus/useNexusData'

export function MemoryPanel({
  area,
  result,
  runs,
  lessons,
}: {
  area: Area
  result: NexusResult
  runs: MemoryRun[]
  lessons: LearningRecord[]
}) {
  const [query, setQuery] = useState('')
  const matches: MemoryMatch[] = query.trim()
    ? rankLessons(query, lessons, 8)
    : result.memoryMatches

  return (
    <div className="subsection nx-memory">
      <div className="nx-section-head">
        <h3><BookOpen size={18} /> حافظهٔ یادگیری — {area.name}</h3>
        <span className="nx-chip">{number(lessons.length, 0)} درس ثبت‌شده · {number(runs.length, 0)} اجرای این محله</span>
      </div>
      <p className="nx-lead">{result.learningNotebook}</p>

      <div className="nx-section-head">
        <h4><Search size={16} /> جست‌وجوی برداری در درس‌ها</h4>
        <small>شباهت کسینوسی بردار واژگانی ۶۴بعدی</small>
      </div>
      <div className="nx-memory-search">
        <input
          aria-label="جست‌وجو در حافظهٔ یادگیری"
          placeholder="مثلاً: گلوگاه دسترسی به استفاده در تهران"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <span className="nx-chip">{number(matches.length, 0)} نتیجه</span>
      </div>
      {!matches.length && (
        <p>سابقهٔ مشابهی پیدا نشد. با ثبت اجراهای بیشتر، درس‌آموخته‌ها اینجا بازیابی می‌شوند.</p>
      )}
      <div className="nx-memory-list">
        {matches.map(({ record, score }) => (
          <article className="nx-memory-card" key={record.id}>
            <div className="nx-bt-headline">
              <strong>{record.problem}</strong>
              <span className="nx-chip">شباهت {number(score * 100, 0)}٪</span>
              <span className="nx-chip">اعتبار: {record.credibility}</span>
            </div>
            <p><b>فرضیه:</b> {record.hypothesis}</p>
            <p><b>اقدام:</b> {record.intervention}</p>
            <p><b>زمینه:</b> {record.context}</p>
            <p><b>خط پایه:</b> {record.baseline}</p>
            <p><b>درس:</b> {record.lesson}</p>
            <p><b>قاعده:</b> {record.rule} · <b>شرط استفادهٔ مجدد:</b> {record.reuseCondition}</p>
            <div className="nx-bt-meta">
              <span>تصمیم: {record.decision}</span>
              <span>پیامد: {record.outcome}</span>
              <span>بازبینی: {record.reviewDate}</span>
              <span>تأیید انسانی: {record.humanApproval}</span>
            </div>
          </article>
        ))}
      </div>

      <div className="nx-section-head">
        <h4><BookOpen size={16} /> اجراهای ثبت‌شدهٔ این محله</h4>
        <small>برای ارزیابی پس از اجرا</small>
      </div>
      {!runs.length && <p>برای این محله هنوز اجرایی با شناسه ذخیره نشده است.</p>}
      {runs.length > 0 && (
        <div className="nx-runs-table-wrap">
          <table className="nx-runs-table">
            <thead>
              <tr>
                <th>تاریخ</th>
                <th>K</th>
                <th>Q</th>
                <th>T</th>
                <th>R</th>
                <th>پوشش</th>
                <th>کالیبراسیون</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.id}>
                  <td>{run.completedAt ? run.completedAt.slice(0, 16).replace('T', ' ') : '—'}</td>
                  <td>{run.axes?.K != null ? number(run.axes.K, 0) : '—'}</td>
                  <td>{run.axes?.Q != null ? number(run.axes.Q, 0) : '—'}</td>
                  <td>{run.axes?.T != null ? number(run.axes.T, 0) : '—'}</td>
                  <td>{run.axes?.R != null ? number(run.axes.R, 0) : '—'}</td>
                  <td>{run.coverage != null ? `${number(run.coverage * 100, 0)}٪` : '—'}</td>
                  <td>{run.calibration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="nx-lead">
        حافظه از جدول‌های اجرا و درس‌آموخته در پایگاه داده خوانده می‌شود. شباهت با بردار سادهٔ محلی محاسبه می‌شود و سرویس بیرونی لازم ندارد.
      </p>
    </div>
  )
}
