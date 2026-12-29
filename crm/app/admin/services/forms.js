'use client';
import { useActionState } from 'react';
import { saveService, saveAccess } from './actions';

const Msg = ({ s }) => (s?.err ? <div className="alert err">{s.err}</div> : s?.ok ? <div className="alert ok">{s.ok}</div> : null);
const TYPE = { per_usd: 'ডলার প্রতি রেট', fixed_bdt: 'নির্দিষ্ট দাম', quote: 'আলোচনা সাপেক্ষে' };

export function ServiceForm({ s }) {
  const [st, act, busy] = useActionState(saveService, null);
  return (
    <form action={act} className="card">
      <Msg s={st} />
      <input type="hidden" name="id" value={s.id} />
      <div className="row" style={{ border: 0, padding: 0 }}><b>{s.name}</b><span className="badge off">{TYPE[s.pricing_type]}</span></div>
      <label>নাম</label><input name="name" defaultValue={s.name} />
      <label>বিবরণ</label><input name="description" defaultValue={s.description || ''} />
      {s.pricing_type === 'per_usd' && <><label>রেট (প্রতি ডলারে কত টাকা)</label><input name="rate_bdt_per_usd" inputMode="decimal" defaultValue={s.rate_bdt_per_usd ?? ''} /></>}
      {s.pricing_type === 'fixed_bdt' && <><label>দাম (৳) <span className="muted">— ০ রাখলে কোটেশন দিতে হবে</span></label><input name="fixed_price_bdt" inputMode="decimal" defaultValue={s.fixed_price_bdt ?? ''} /></>}
      <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" name="active" defaultChecked={s.active} style={{ width: 'auto' }} /> গ্রাহকদের জন্য চালু</label>
      <button className="btn block" disabled={busy}>সংরক্ষণ</button>
    </form>
  );
}

// type: legal | health — দুই ভাগের আলাদা আইডি
export function AccessForm({ v, type = 'legal' }) {
  const health = type === 'health';
  const [st, act, busy] = useActionState(saveAccess, null);
  return (
    <form action={act} className="card" id={`access-${type}`}>
      <input type="hidden" name="type" value={type} />
      <div className="wt-h"><h2>{health ? 'হেলথ আইডি' : 'লিগ্যাল আইডি'}</h2><span className={`wt-pill ${type}`}>{health ? 'শুধু হেলথ তালিকা' : 'বাকি সব কাস্টমার'}</span></div>
      <p className="muted">অর্ডারের সময় গ্রাহক "না" বললে এই লিংক আর আইডি দেখানো হবে।</p>
      {health && !v?.link && !v?.business_portfolio_id && <div className="alert warn">এখনো আইডি দেওয়া হয়নি, তাই হেলথের গ্রাহকরা কোনো আইডি দেখছেন না।</div>}
      <Msg s={st} />
      <label htmlFor={`al-${type}`}>এক্সেস লিংক</label><input id={`al-${type}`} name="link" defaultValue={v?.link || ''} placeholder="https://business.facebook.com/..." />
      <label htmlFor={`ab-${type}`}>Business Portfolio ID</label><input id={`ab-${type}`} name="bpid" defaultValue={v?.business_portfolio_id || ''} />
      <button className="btn block" disabled={busy}>{health ? 'হেলথ আইডি সংরক্ষণ' : 'লিগ্যাল আইডি সংরক্ষণ'}</button>
    </form>
  );
}
