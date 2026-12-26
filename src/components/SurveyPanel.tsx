import { ClipboardList, Save } from 'lucide-react'
import { number } from '../lib/indicators'
import { SURVEY_ITEMS } from '../lib/nexus/config'
import type { SurveyScores } from '../lib/nexus/types'

const LAYERS: { key: keyof SurveyScores; label: string }[] = [
  { key: 'capacity', label: 'ظرفیت (C)' },
  { key: 'access', label: 'دسترسی (A)' },
  { key: 'use', label: 'استفاده (U)' },
  { key: 'experience', label: 'تجربه (E)' },
  { key: 'outcome', label: 'پیامد (O)' },
]

const SCALE: { value: number; label: string }[] = [
  { value: 1, label: 'خیلی کم' },
  { value: 2, label: 'کم' },
  { value: 3, label: 'متوسط' },
  { value: 4, label: 'زیاد' },
  { value: 5, label: 'خیلی زیاد' },
]

export function SurveyPanel({
  answers,
  scores,
  onChange,
  onSave,
  saving,
  message,
  hasArea,
}: {
  answers: Record<string, number>
  scores: SurveyScores | null
  onChange: (code: string, value: number) => void
  onSave: () => void
  saving: boolean
  message: string
  hasArea: boolean
}) {
  const answered = SURVEY_ITEMS.filter((item) => answers[item.code] >= 1 && answers[item.code] <= 5).length
  return (
    <div className="subsection nx-survey">
      <div className="nx-section-head">
        <h3><ClipboardList size={18} /> پیمایش ۱۵ گویه‌ای محله</h3>
        <span className="nx-chip">{number(answered, 0)} از {number(SURVEY_ITEMS.length, 0)} پاسخ</span>
      </div>
      <p className="nx-lead">
        پاسخ‌ها با مقیاس ۱ تا ۵ ثبت می‌شوند. گویه‌های C3 و O2 معکوس‌اند و O2 خارج از نمرهٔ اصلی پیامد می‌ماند. پاسخ‌ها برای لایه‌های
        C/A/U/E/O در موتور NEXUS استفاده می‌شوند و در پایگاه داده ذخیره می‌گردند.
      </p>
      {!hasArea && <p className="nx-step-reason">برای ذخیرهٔ پیمایش، یک محلهٔ دارای شناسه انتخاب کنید.</p>}
      <div className="nx-survey-list">
        {LAYERS.map((layer) => (
          <section key={layer.key} className="nx-survey-layer">
            <h4>{layer.label}</h4>
            {SURVEY_ITEMS.filter((item) => item.layer === layer.key).map((item) => (
              <div className="nx-survey-item" key={item.code}>
                <div className="nx-survey-q">
                  <bdi>{item.code}</bdi>
                  <span>{item.text}{item.reverse ? ' (معکوس)' : ''}</span>
                </div>
                <div className="nx-survey-scale" role="group" aria-label={`پاسخ ${item.code}`}>
                  {SCALE.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={answers[item.code] === option.value}
                      onClick={() => onChange(item.code, option.value)}
                      title={option.label}
                    >
                      {number(option.value, 0)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </section>
        ))}
      </div>
      <div className="nx-survey-actions">
        <button className="outline" type="button" disabled={!hasArea || saving || !answered} onClick={onSave}>
          <Save size={16} /> {saving ? 'در حال ذخیره…' : 'ذخیره و اعمال در تحلیل'}
        </button>
        {message && <span role="status" className="nx-survey-message">{message}</span>}
      </div>
      {scores && (
        <div className="nexus-grid">
          {LAYERS.map((layer) => {
            const value = scores[layer.key]
            return (
              <div className="nexus-cell" key={layer.key}>
                <span>{layer.label}</span>
                <strong>{typeof value === 'number' ? number(value, 0) : '—'}</strong>
                <small>از ۱۰۰</small>
              </div>
            )
          })}
        </div>
      )}
      {scores && scores.triggers.length > 0 && (
        <p className="nx-step-reason">
          محرک‌های هشدار پیمایش: {scores.triggers.join('، ')} — این محرک‌ها در شاهد فرضیه‌های علّی وارد می‌شوند.
        </p>
      )}
    </div>
  )
}
