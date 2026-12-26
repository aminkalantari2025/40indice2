import { AlertTriangle, GitBranch, ShieldCheck, Wrench } from 'lucide-react'
import { number, type Area } from '../lib/indicators'
import type { NexusResult } from '../lib/nexus/bridge'
import { capitalLabelFa, stageLabel } from '../lib/nexus/causal'
import type { HypothesisVerdict, InterventionStatus, DecisionVerdict } from '../lib/nexus/types'

const HYPOTHESIS_LABEL: Record<HypothesisVerdict, string> = {
  SUPPORTED: 'تأییدشده',
  PARTIALLY_SUPPORTED: 'نسبتاً تأییدشده',
  INCONCLUSIVE: 'نامشخص',
  REJECTED: 'ردشده',
}

const STATUS_LABEL: Record<InterventionStatus, string> = {
  ELIGIBLE: 'قابل اجرا',
  CONDITIONAL: 'مشروط',
  NEEDS_DATA: 'نیازمند داده',
  NEEDS_REDESIGN: 'نیازمند بازطراحی',
  REJECTED: 'ردشده',
}

const VERDICT_LABEL: Record<DecisionVerdict, string> = {
  SCALE: 'گسترش',
  MODIFY: 'اصلاح',
  CONTINUE_MONITORING: 'پایش ادامه‌دار',
  REDESIGN: 'بازطراحی',
  STOP: 'توقف',
  INSUFFICIENT_EVIDENCE: 'شاهد ناکافی',
}

const verdictClass = (verdict: HypothesisVerdict) =>
  verdict === 'SUPPORTED'
    ? 'nx-chip nx-chip-ok'
    : verdict === 'PARTIALLY_SUPPORTED'
      ? 'nx-chip nx-chip-warn'
      : verdict === 'REJECTED'
        ? 'nx-chip nx-chip-bad'
        : 'nx-chip'

export function CausalInterventionPanel({ area, result }: { area: Area; result: NexusResult }) {
  const { hypotheses, interventions, priorities, evaluations, causalGraph, chain } = result
  return (
    <div className="subsection nx-analysis">
      <div className="nx-section-head">
        <h3><GitBranch size={18} /> استنتاج علّی — {area.name}</h3>
        <span className="nx-chip">{number(hypotheses.length, 0)} فرضیه · {number(interventions.length, 0)} مداخله</span>
      </div>

      <section className="nx-block">
        <div className="nx-section-head">
          <h4><GitBranch size={16} /> گراف علّی زنجیره C→A→U→E→O</h4>
          <small>لبه‌ها: افت/افزایش و فرضیه‌های پشتیبان</small>
        </div>
        <div className="nx-graph" role="list" aria-label="گراف علّی زنجیره">
          {causalGraph.nodes.filter((n) => n.kind === 'stage').map((node) => (
            <div className="nx-graph-node" role="listitem" key={node.id}>
              <span>{node.label}</span>
              <strong>{node.score !== null ? number(node.score, 0) : '—'}</strong>
            </div>
          ))}
        </div>
        <ul className="nexus-list nx-edge-list">
          {causalGraph.edges.map((edge, index) => (
            <li key={index}>
              <bdi>{edge.from}</bdi> → <bdi>{edge.to}</bdi> · {edge.label}
              {edge.bottleneckId ? ` · ${edge.bottleneckId}` : ''}
            </li>
          ))}
        </ul>
        <p className="nx-lead">
          گراف از امتیاز لایه‌های زنجیره و گلوگاه‌ها ساخته شده است. جهت لبه‌ها فرضی است و آزمون علیت انجام نشده است.
        </p>
      </section>

      <section className="nx-block">
        <div className="nx-section-head">
          <h4><AlertTriangle size={16} /> فرضیه‌های علّی و حکم شاهد</h4>
          <small>حکم از شاهد حمایتی و مخالف محاسبه می‌شود</small>
        </div>
        {!hypotheses.length && <p>فرضیه‌ای ساخته نشد؛ برای این محدوده گلوگاه یا دادهٔ کافی وجود ندارد.</p>}
        <div className="nx-hyp-list">
          {hypotheses.map((h) => (
            <article className="nx-hyp-card" key={h.id}>
              <div className="nx-bt-headline">
                <strong>{h.statement}</strong>
                <span className={verdictClass(h.verdict)}>حکم: {HYPOTHESIS_LABEL[h.verdict]}</span>
              </div>
              <p className="nx-hyp-friction">{h.friction}</p>
              <div className="nx-bt-meta">
                <span>تعداد منابع مستقل: {number(h.sourceIndependence, 0)}</span>
                <span>تقدم زمانی: {h.temporalPrecedence ? 'برقرار' : 'نامشخص'}</span>
                <span>گلوگاه: {h.bottleneckId}</span>
              </div>
              <div className="nx-hyp-grid">
                <div>
                  <b>شاهد حمایتی</b>
                  {h.supporting.length ? <ul>{h.supporting.map((item, i) => <li key={i}>{item}</li>)}</ul> : <small>ندارد</small>}
                </div>
                <div>
                  <b>شاهد مخالف</b>
                  {h.opposing.length ? <ul>{h.opposing.map((item, i) => <li key={i}>{item}</li>)}</ul> : <small>ندارد</small>}
                </div>
                <div>
                  <b>میانجی‌ها</b>
                  {h.mediators.length ? <ul>{h.mediators.map((item, i) => <li key={i}>{item}</li>)}</ul> : <small>ندارد</small>}
                </div>
                <div>
                  <b>مخدوش‌کننده‌ها و تعدیل‌گرها</b>
                  <ul>
                    {[...h.confounders, ...h.moderators].slice(0, 5).map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                </div>
                <div>
                  <b>فرضیه‌های رقیب</b>
                  <ul>{h.alternatives.map((item, i) => <li key={i}>{item}</li>)}</ul>
                </div>
                <div>
                  <b>دادهٔ مفقود</b>
                  {h.missing.length ? <ul>{h.missing.map((item, i) => <li key={i}>{item}</li>)}</ul> : <small>ندارد</small>}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="nx-block">
        <div className="nx-section-head">
          <h4><Wrench size={16} /> مداخله‌های پیشنهادی و ارزیابی</h4>
          <small>خط پایه، معیار موفقیت و حکم ارزیابی</small>
        </div>
        {!interventions.length && <p>مداخله‌ای طراحی نشد؛ گلوگاه کافی برای اتصال مداخله وجود ندارد.</p>}
        <div className="nx-int-list">
          {interventions.map((iv) => {
            const priority = priorities.find((p) => p.interventionId === iv.id)
            const evaluation = evaluations.find((e) => e.interventionId === iv.id)
            return (
              <article className="nx-int-card" key={iv.id}>
                <div className="nx-bt-headline">
                  <strong>{iv.title}</strong>
                  <span className="nx-chip">سرمایه: {capitalLabelFa(iv.capital)}</span>
                  <span className={iv.status === 'ELIGIBLE' || iv.status === 'CONDITIONAL' ? 'nx-chip nx-chip-ok' : 'nx-chip nx-chip-warn'}>
                    وضعیت: {STATUS_LABEL[iv.status]}
                  </span>
                  {priority && <span className="nx-chip">اولویت: {number(priority.priority, 0)}</span>}
                </div>
                <p className="nx-hyp-friction">{iv.problem}</p>
                <p><b>فرضیهٔ علّی:</b> {iv.causalHypothesis}</p>
                <p><b>نظریهٔ تغییر:</b> {iv.theoryOfChange}</p>
                <p><b>سازوکار:</b> {iv.mechanism}</p>
                <div className="nx-bt-meta">
                  <span>مسئول: {iv.responsible}</span>
                  <span>مدت: {iv.durationMonths ?? '—'} ماه</span>
                  <span>جمعیت متأثر: {iv.affectedPopulation !== null ? number(iv.affectedPopulation, 0) : '—'}</span>
                  <span>هدف: {iv.targetDate}</span>
                </div>
                <div className="nx-int-grid">
                  <div><b>خط پایه</b><p>{iv.baseline}</p></div>
                  <div><b>شاخص خروجی</b><p>{iv.outputIndicator}</p></div>
                  <div><b>شاخص پیامد</b><p>{iv.outcomeIndicator}</p></div>
                  <div><b>معیار موفقیت</b><p>{iv.successCriteria}</p></div>
                  <div><b>قواعد توقف/گسترش/اصلاح</b><p>{iv.stopRule} {iv.scaleRule} {iv.adjustRule}</p></div>
                  <div><b>ریسک و اثر جانبی</b><p>{[...iv.risks, ...iv.sideEffects].join('؛ ')}</p></div>
                </div>
                {evaluation && (
                  <div className="nx-eval">
                    <div className="nx-bt-headline">
                      <b>ارزیابی پس از اجرا</b>
                      <span className={evaluation.verdict === 'SCALE' ? 'nx-chip nx-chip-ok' : 'nx-chip nx-chip-warn'}>
                        حکم: {VERDICT_LABEL[evaluation.verdict]}
                      </span>
                      <span className="nx-chip">
                        تغییر میانگین محورها: {evaluation.change !== null ? number(evaluation.change, 1) : '—'}
                      </span>
                    </div>
                    <ul>{evaluation.notes.map((note, i) => <li key={i}>{note}</li>)}</ul>
                    <small>معیار موفقیت: {evaluation.criteriaMet ? 'برآورده شد' : 'برآورده نشده یا در انتظار پایش'}</small>
                  </div>
                )}
              </article>
            )
          })}
        </div>
        <p className="nx-lead">
          ارزیابی از مقایسهٔ اجرای فعلی با اجرای قبلی همین محدوده در پایگاه داده ساخته می‌شود. اگر اجرای قبلی نباشد، حکم «شاهد ناکافی» است.
        </p>
        <p className="nx-lead">
          گلوگاه اصلی فعلی: <b>{chain.primaryBottleneck ?? 'نامشخص'}</b> — لایه‌ها: {(['C', 'A', 'U', 'E', 'O'] as const).map((s) => `${stageLabel(s)} ${chain[s] !== null ? number(chain[s]!, 0) : '—'}`).join(' · ')}
        </p>
        <p className="nx-lead"><ShieldCheck size={13} /> حفاظت: اثر منفی روی بیش از یک سرمایه مداخله را رد می‌کند.</p>
      </section>
    </div>
  )
}
