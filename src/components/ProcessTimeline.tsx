import { useState } from 'react'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Database,
  Network,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { number, type Area } from '../lib/indicators'
import type { CycleResult, CycleStepStatus } from '../lib/nexus/agents'
import { enrichNexusNarrative } from '../lib/nexus.functions'

interface Step {
  key: string
  agent: string
  title: string
  desc: string
  detail: string
  state: CycleStepStatus
  reason?: string
  icon: typeof Activity
  durationMs: number
}

const STEP_ICON: Record<string, typeof Activity> = {
  understand: ClipboardList,
  plan: BarChart3,
  collect: Database,
  analyze: Activity,
  causal: Network,
  bottleneck: AlertTriangle,
  design: ShieldCheck,
  decide: CheckCircle2,
  validate: ShieldCheck,
  learn: BookOpen,
}

const stateLabel: Record<CycleStepStatus, string> = {
  done: 'انجام شد',
  warn: 'نیازمند تکمیل',
  active: 'در حال اجرا',
}

export function ProcessTimeline({ area, cycle }: { area: Area; cycle: CycleResult }) {
  const { result, steps: trace, state, narrative } = cycle
  const { decisionCard } = result
  const [llmText, setLlmText] = useState('')
  const [llmError, setLlmError] = useState('')
  const [llmBusy, setLlmBusy] = useState(false)

  async function generateNarrative() {
    setLlmBusy(true)
    setLlmError('')
    try {
      const res = await enrichNexusNarrative({ data: { city: area.city, area: area.name, context: narrative } })
      if (res.ok) {
        setLlmText(res.text)
      } else {
        setLlmText('')
        setLlmError(res.error || 'تولید روایت ناموفق بود.')
      }
    } catch {
      setLlmError('فراخوانی مدل زبانی از سرور ناموفق بود.')
    } finally {
      setLlmBusy(false)
    }
  }

  const steps: Step[] = trace.map((step) => ({
    ...step,
    desc: step.desc,
    state: step.status,
    icon: STEP_ICON[step.key] ?? Activity,
  }))

  return (
    <div className="subsection nx-timeline-wrap">
      <div className="nx-section-head">
        <h3>
          <Activity size={18} /> چرخهٔ اجرای عامل فراشناختی
        </h3>
        <span className="nx-chip">
          چرخهٔ ۱ از ۳ · <b>{number(decisionCard.indicatorCoverage * 100, 0)}٪</b> پوشش
        </span>
      </div>
      <p className="nx-lead">
        هر گام عامل تابع واقعی خود را اجرا می‌کند و زمان و نتیجه ثبت می‌شود. وضعیت گام اعتبارسنجی به کالیبراسیون فعلی وصل است.
      </p>
      <ol className="nx-timeline">
        {steps.map((step, index) => {
          const Icon = step.icon
          return (
            <li key={step.key} className={`nx-step nx-step-${step.state}`}>
              <div className="nx-step-rail">
                <span className="nx-step-node">
                  <Icon size={17} />
                </span>
                {index < steps.length - 1 && <span className="nx-step-line" />}
              </div>
              <div className="nx-step-body">
                <div className="nx-step-top">
                  <strong>{step.title}</strong>
                  <span className="nx-step-agent">{step.agent}</span>
                  <span className="nx-step-state">
                    {step.state === 'warn' && <AlertTriangle size={13} />}
                    {stateLabel[step.state]}
                  </span>
                </div>
                <p>{step.desc}</p>
                <small>{step.detail} · {number(step.durationMs, 1)} میلی‌ثانیه</small>
                {step.state === 'warn' && step.reason && (
                  <p className="nx-step-reason">
                    <AlertTriangle size={12} /> {step.reason}
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ol>

      <section className="nx-block">
        <div className="nx-section-head">
          <h4><Activity size={16} /> وضعیت فراشناختی اجرا</h4>
          <span className="nx-chip">{state.cycleCount > 0 ? `${number(state.cycleCount, 0)} اصلاح ثبت شد` : 'بدون اصلاح'}</span>
        </div>
        <div className="nexus-grid">
          <div className="nexus-cell"><span>پیشرفت</span><strong>{number(state.progress * 100, 0)}٪</strong><small>{number(steps.length, 0)} گام عامل</small></div>
          <div className="nexus-cell"><span>کیفیت خروجی</span><strong>{number(state.quality * 100, 0)}٪</strong><small>پوشش شاخص‌ها</small></div>
          <div className="nexus-cell"><span>کفایت شواهد</span><strong>{number(state.evidenceSufficiency * 100, 0)}٪</strong><small>تابع کالیبراسیون</small></div>
          <div className="nexus-cell"><span>خطاها</span><strong>{number(state.errors.length, 0)}</strong><small>{state.errors.length ? state.errors[0].message : 'خطایی ثبت نشد'}</small></div>
        </div>
      </section>

      <section className="nx-block">
        <div className="nx-section-head">
          <h4><BookOpen size={16} /> روایت اجرا</h4>
          <button className="outline" type="button" disabled={llmBusy} onClick={generateNarrative}>
            <Sparkles size={15} /> {llmBusy ? 'در حال تولید…' : 'تولید روایت با مدل زبانی'}
          </button>
        </div>
        <pre className="nx-narrative">{narrative}</pre>
        {llmError && <p className="nx-step-reason"><AlertTriangle size={12} /> {llmError}</p>}
        {llmText && (
          <div className="nx-llm-box">
            <span className="nx-eyebrow">روایت مدل زبانی</span>
            <p>{llmText}</p>
          </div>
        )}
        <p className="nx-lead">
          روایت پایه بدون مدل زبانی و از خروجی محاسبات ساخته می‌شود. روایت مدل زبانی فقط وقتی نمایش داده می‌شود که کلید و تنظیمات LLM در محیط سرور موجود باشد.
        </p>
      </section>
    </div>
  )
}
