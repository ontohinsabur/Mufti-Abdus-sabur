'use client';
import { useActionState, useRef } from 'react';
import { saveRates } from './actions';

export default function Rates({ customerId, services, rates, compact = false }) {
  const [s, act, busy] = useActionState(saveRates, null);
  const ref = useRef(null);
  const hasAny = (rates || []).some((r) => Number(r.rate_bdt_per_usd) > 0 || Number(r.fixed_price_bdt) > 0);
  // সব আলাদা রেট মুছে সাধারণ দামে ফেরত
  const clearAll = () => {
    if (!confirm('এই গ্রাহকের সব আলাদা রেট বাতিল করবেন? এরপর তিনি সাধারণ দামে অর্ডার করবেন।')) return;
    ref.current.querySelectorAll('input[name^="rate_"], input[name^="fixed_"]').forEach((i) => { i.value = ''; });
    ref.current.requestSubmit();
  };
  const by = Object.fromEntries((rates || []).map((r) => [r.service_id, r]));
  return (
    <form action={act} ref={ref} className={compact ? 'cr-form' : 'card'}>
      {!compact && <h2>এই গ্রাহকের আলাদা রেট</h2>}
      <p className="muted">ফাঁকা রাখলে সাধারণ রেট প্রযোজ্য হবে।</p>
      {s?.err && <div className="alert err">{s.err}</div>}{s?.ok && <div className="alert ok">{s.ok}</div>}
      <input type="hidden" name="customer_id" value={customerId} />
      <table className="t"><tbody>
        {services.filter((x) => x.pricing_type !== 'quote').map((x) => (
          <tr key={x.id}>
            <td>{x.name}<div className="muted">সাধারণ: {x.pricing_type === 'per_usd' ? `৳${x.rate_bdt_per_usd ?? '—'}/ডলার` : `৳${x.fixed_price_bdt ?? '—'}`}</div></td>
            <td style={{ width: 130 }}>
              <input type="hidden" name="service_id" value={x.id} />
              {x.pricing_type === 'per_usd'
                ? <input name={`rate_${x.id}`} inputMode="decimal" defaultValue={by[x.id]?.rate_bdt_per_usd ?? ''} placeholder="৳/ডলার" />
                : <input name={`fixed_${x.id}`} inputMode="decimal" defaultValue={by[x.id]?.fixed_price_bdt ?? ''} placeholder="৳" />}
            </td>
          </tr>
        ))}
      </tbody></table>
      <button className="btn block" disabled={busy}>{busy ? 'সংরক্ষণ হচ্ছে…' : 'রেট সংরক্ষণ'}</button>
      {hasAny && <button type="button" className="btn block ghost cr-clear" disabled={busy} onClick={clearAll}>সব আলাদা রেট বাতিল</button>}
    </form>
  );
}
