'use client';
import { useState } from 'react';

import { METHOD } from '@/lib/methods';
export { METHOD };

export function enabledMethods(pay) {
  const m = [];
  ['bkash', 'nagad', 'rocket', 'bank'].forEach((k) => pay?.[k]?.enabled && m.push(k));
  // ক্যাশ শুধু অ্যাডমিনের জন্য — কাস্টমারের তালিকায় কখনো আসে না
  return m;
}

// method picker + account details + sender/trx inputs (names: method, sender, trx)
export default function PayMethod({ pay, admin, noLabel, onlyAccount, onlyInputs }) {
  const list = admin ? ['bkash', 'nagad', 'rocket', 'bank', 'cash'] : enabledMethods(pay);
  const [m, setM] = useState(list[0] || '');
  const [copied, setCopied] = useState(false);
  if (!list.length) return <div className="alert warn">এখন কোনো পেমেন্ট পদ্ধতি চালু নেই। হোয়াটসঅ্যাপে যোগাযোগ করুন।</div>;
  const acc = pay?.[m] || {};
  const num = m === 'bank' ? acc.account_number : acc.number;
  const copy = async () => { try { await navigator.clipboard.writeText(num); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} };
  return (
    <div>
      {!noLabel && <label>পেমেন্ট পদ্ধতি</label>}
      <div className="pm-tiles">{list.map((k) => <button type="button" key={k} className={`pm-tile mt-${k} ${m === k ? 'on' : ''}`} aria-pressed={m === k} onClick={() => setM(k)}><b>{METHOD[k]}</b><small>{k === 'cash' ? 'হাতে' : k === 'bank' ? 'ট্রান্সফার' : pay?.[k]?.account_type || 'Personal'}</small></button>)}</div>
      <input type="hidden" name="method" value={m} />
      {!admin && num && (
        <div className="pm-acc">
          <div className="pm-acc-t">
            <small>{m === 'bank' ? <>ব্যাংক: <b>{acc.bank_name || ''}</b> · নাম: <b>{acc.account_name}</b> · শাখা: {acc.branch}{acc.routing_number ? ` · রাউটিং: ${acc.routing_number}` : ''}</> : <>{METHOD[m]} ({acc.account_type || 'Personal'}) নম্বরে <b>Send Money</b> করুন</>}</small>
            <b className="pm-num">{num}</b>
          </div>
          <button type="button" className={`pm-copy ${copied ? 'ok' : ''}`} onClick={copy} aria-label="নম্বর কপি">{copied ? '✓ কপি' : 'কপি'}</button>
          {acc.instructions && <p className="muted" style={{ flexBasis: '100%', margin: 0 }}>{acc.instructions}</p>}
        </div>
      )}
      {onlyAccount ? null : <>
      {m !== 'cash' && (<>
        {m !== 'bank' && <><label>যে নম্বর থেকে পাঠিয়েছেন</label><input name="sender" inputMode="tel" placeholder="01XXXXXXXXX" /></>}
        <label>ট্রানজেকশন আইডি (TrxID){admin ? ' — ঐচ্ছিক' : ''}</label><input name="trx" placeholder="যেমন: DKN7U8UORN" />
      </>)}
      {m === 'cash' && !admin && <p className="muted">ক্যাশ পেমেন্ট অ্যাডমিন হাতে পেয়ে নিশ্চিত করবেন।</p>}
      </>}
    </div>
  );
}
