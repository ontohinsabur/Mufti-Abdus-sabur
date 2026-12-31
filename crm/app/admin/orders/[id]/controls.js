'use client';
import { useActionState, useState } from 'react';
import { changeStatus, setPrice, saveNote, splitOrder, deleteOrder } from '../actions';
import { STATUS, usd } from '@/lib/format';
import { SettleForm } from '@/components/AdminMoney';
import Icon from '@/components/Icon';

const Msg = ({ s }) => (s?.err ? <div className="alert err">{s.err}</div> : s?.ok ? <div className="alert ok">{s.ok}</div> : null);
const ORDER = ['pending', 'accepted', 'running', 'off', 'completed', 'cancelled'];

const STEPS = [['pending', 'গ্রহণ'], ['accepted', 'গৃহীত'], ['running', 'এড রানিং'], ['completed', 'সম্পন্ন']];
const STEP_I = { pending: 0, accepted: 1, running: 2, off: 2, completed: 3 };

// পরের স্বাভাবিক ধাপের বড় বোতাম + অন্য অবস্থার ছোট মেনু
function nextActions(o) {
  const ad = o.pricing_type === 'per_usd';
  switch (o.status) {
    case 'pending': return [['accepted', '✓ অর্ডার গ্রহণ করুন']];
    case 'accepted': return [['running', ad ? '▶ এড রানিং শুরু করুন' : '▶ কাজ শুরু করুন']];
    case 'running': return ad ? [['completed', '✓ সম্পন্ন করুন'], ['off', '⏸ অফ করুন']] : [['completed', '✓ সম্পন্ন করুন']];
    case 'off': return [['running', '▶ আবার চালু করুন'], ['completed', '✓ সম্পন্ন করুন']];
    default: return [];
  }
}

export function StatusPanel({ o, children }) {
  const [s, act, busy] = useActionState(changeStatus, null);
  const [ds, del, deleting] = useActionState(deleteOrder, null);
  // এড কখনো চালু হয়নি: অপেক্ষমাণ, গৃহীত, বা চালুর আগেই বাতিল
  const canDelete = o.status === 'pending' || o.status === 'accepted' || (o.status === 'cancelled' && !o.run_start);
  const step = STEP_I[o.status] ?? -1;
  const paid = Number(o.paid_amount || 0);
  const paidLock = o.status === 'completed' && paid > 0; // সম্পন্ন হওয়া পরিশোধিত অর্ডার বাতিল নয়; বাকিগুলোর টাকা ব্যালেন্সে যায়
  const cancelAsk = 'অর্ডারটি বাতিল করবেন?' + (paid > 0 ? `\n\nপরিশোধ করা পুরো ৳${paid.toLocaleString('bn-BD')} কাস্টমারের ব্যালেন্সে জমা হবে।` + (o.run_start ? '\n\nএডে কিছু খরচ হয়ে থাকলে বাতিল না করে "অব্যবহৃত বাজেট / ফেরত" ব্যবহার করুন, তাহলে শুধু বাকি টাকা ফেরত যাবে।' : '') : '');
  const acts = nextActions(o).filter(([a]) => !(paidLock && a === 'cancelled'));
  const others = ORDER.filter((st) => st !== o.status && !acts.some(([a]) => a === st));
  return (
    <section className="od-card ods">
      <div className="ods-h">
        <h2>অর্ডারের অবস্থা</h2>
        <details className="odm">
          <summary aria-label="অন্য অবস্থা">⋮</summary>
          <div className="odm-pop">
            <small className="odm-cap">অবস্থা বদলান</small>
            {others.map((st) => (
              <form key={st} action={act}>
                <input type="hidden" name="id" value={o.id} /><input type="hidden" name="status" value={st} />
                <button className={st === 'cancelled' ? 't-bad' : ''} disabled={busy || (st === 'cancelled' && paidLock)} title={st === 'cancelled' && paidLock ? 'সম্পন্ন হওয়া পরিশোধিত অর্ডার বাতিল করা যাবে না' : undefined}
                  onClick={(e) => { if (st === 'cancelled' && !window.confirm(cancelAsk)) e.preventDefault(); }}>{STATUS[st].label}{st === 'cancelled' && paidLock ? ' 🔒' : ''}</button>
              </form>
            ))}
            {canDelete && (
              <form action={del} className="odm-del">
                <input type="hidden" name="id" value={o.id} />
                <button className="t-bad" disabled={deleting}
                  onClick={(e) => { if (!window.confirm('অর্ডারটি পুরোপুরি ডিলিট করবেন?\n\nইনভয়েস, পেমেন্ট ও এই অর্ডারের সব হিসাব মুছে যাবে। আর ফেরানো যাবে না। কাস্টমার কোনো নোটিফিকেশন পাবেন না।')) e.preventDefault(); }}>
                  🗑 {deleting ? 'ডিলিট হচ্ছে…' : 'অর্ডার ডিলিট'}
                </button>
              </form>
            )}
          </div>
        </details>
      </div>
      <Msg s={s} /><Msg s={ds} />
      {o.status === 'cancelled' ? <p className="oc-cancel">এই অর্ডার বাতিল করা হয়েছে।</p> : (
        <div className="ods-steps">
          {STEPS.map(([k, l], i) => (
            <span key={k} className={`${i < step || (i === step && o.status === 'completed') ? 'done' : ''} ${i === step ? 'cur' : ''} ${o.status === 'off' && i === 2 ? 'paused' : ''}`}>
              <i>{i < step || o.status === 'completed' ? '✓' : i + 1}</i>{o.status === 'off' && i === 2 ? 'অফ' : l}
            </span>
          ))}
        </div>
      )}
      {children}
      {acts.length > 0 && (
        <div className="ods-acts">
          {acts.map(([st, label], i) => (
            <form key={st} action={act}>
              <input type="hidden" name="id" value={o.id} /><input type="hidden" name="status" value={st} />
              <button className={i === 0 ? 'btn ods-main' : 'btn ghost'} disabled={busy}>{busy ? 'অপেক্ষা করুন…' : label}</button>
            </form>
          ))}
        </div>
      )}
      <p className="od-help">অবস্থা বদলালে কাস্টমার নোটিফিকেশন পান। এড রানিং-এ সময় গোনা শুরু হয়, অফ করলে থেমে থাকে, সময় শেষে নিজে থেকে সম্পন্ন হয়।</p>
    </section>
  );
}

// unused budget: settle (bill only what was spent) or split the rest into a new order
export function UnusedPanel({ o }) {
  const [s4, a4, b4] = useActionState(splitOrder, null);
  const [open, setOpen] = useState('');
  const canSettle = o.pricing_type === 'per_usd' && ['running', 'off', 'completed'].includes(o.status) && o.spent_usd == null && !o.split_child;
  const canSplit = o.status === 'off' && o.pricing_type === 'per_usd' && !o.split_child;
  return (
    <section className="od-card">
      <h2>অব্যবহৃত বাজেট / ফেরত</h2>
      <p className="od-help" style={{ marginTop: -6 }}>পুরো বাজেট খরচ না হলে বা অর্ডার বন্ধ হলে এখানে হিসাব মেলান</p>
      {o.spent_usd != null && <div className="alert ok">হিসাব মেলানো হয়েছে: খরচ {usd(o.spent_usd)}।</div>}
      {o.split_child && <div className="alert ok">বাকি বাজেট দিয়ে নতুন অর্ডার তৈরি হয়েছে।</div>}
      {(canSettle || canSplit) && (
        <div className="od-btnrow">
          {canSettle && <button type="button" className={`od-btn ${open === 'settle' ? 'on' : ''}`} onClick={() => setOpen(open === 'settle' ? '' : 'settle')}>খরচ অনুযায়ী বিল / ফেরত</button>}
          {canSplit && <button type="button" className={`od-btn ${open === 'split' ? 'on' : ''}`} onClick={() => setOpen(open === 'split' ? '' : 'split')}>বাকি অংশ দিয়ে নতুন অর্ডার</button>}
        </div>
      )}
      {open === 'settle' && <div style={{ marginTop: 12 }}><SettleForm o={o} bare /></div>}
      {open === 'split' && (
        <form action={a4} style={{ marginTop: 12 }}>
          <Msg s={s4} />
          <p className="muted">যতটুকু খরচ হয়েছে সেটুকু এই অর্ডারে বিল হবে, বাকি বাজেট দিয়ে নতুন অর্ডার তৈরি হবে। দুইটা মিলিয়ে গ্রাহকের মোট টাকা আগের মতোই থাকবে।</p>
          <input type="hidden" name="id" value={o.id} />
          <label>কত ডলার খরচ হয়েছে? (মোট বাজেট {usd(o.budget_usd)})</label>
          <input name="spent" inputMode="decimal" placeholder="যেমন 4.50" />
          <button className="btn block" disabled={b4}>নতুন অর্ডার তৈরি করুন</button>
        </form>
      )}
    </section>
  );
}

// এডিট পাতায়: মোট দাম (এড অর্ডারে বাজেটও বদলায়) আর অ্যাডমিন নোট
export function PriceNote({ o }) {
  const [s2, a2, b2] = useActionState(setPrice, null);
  const [s3, a3, b3] = useActionState(saveNote, null);
  const [tot, setTot] = useState(o.total_bdt ?? '');
  const adBudget = o.pricing_type === 'per_usd' && Number(o.rate_bdt_per_usd) > 0 && ['pending', 'accepted', 'running'].includes(o.status);
  return (
    <>
      <form action={a2} className="card eo">
        <h2 style={{ margin: 0 }}>{o.quote_status === 'pending' ? 'দাম (কোটেশন) ঠিক করুন' : 'মোট দাম'}</h2><Msg s={s2} />
        <input type="hidden" name="id" value={o.id} />
        <label>মোট টাকা (৳)</label><input name="total" inputMode="decimal" defaultValue={o.total_bdt ?? ''} onChange={(e) => setTot(e.target.value)} />
        {adBudget && Number(tot) > 0 && <small className="muted">ডলার বাজেটও বদলে হবে ${(Number(tot) / Number(o.rate_bdt_per_usd)).toFixed(2)} (রেট ৳{Number(o.rate_bdt_per_usd)})</small>}
        <div className="eo-actions"><button className="btn" disabled={b2}>দাম সংরক্ষণ</button></div>
      </form>
      <form action={a3} className="card eo">
        <h2 style={{ margin: 0 }}>অ্যাডমিন নোট</h2><Msg s={s3} />
        <input type="hidden" name="id" value={o.id} />
        <textarea name="admin_note" rows={3} defaultValue={o.admin_note || ''} placeholder="গ্রাহকও এই নোট দেখতে পাবেন" />
        <div className="eo-actions"><button className="btn" disabled={b3}>নোট সংরক্ষণ</button></div>
      </form>
    </>
  );
}
