'use client';
import { startTransition, useActionState, useEffect, useMemo, useState } from 'react';
import { payOrders, payWithWallet, requestWithdraw } from '@/app/payments/actions';
import PayMethod from '@/components/PayMethod';
import { bnNum, parseTk } from '@/lib/format';

const Msg = ({ s }) => (s?.err ? <div className="alert err">{s.err}</div> : s?.ok ? <div className="alert ok">{s.ok}</div> : null);

// কাস্টমার কত টাকা পাঠিয়েছেন: বাছাই করা মোটের চেয়ে কম হলে জমা আটকায় (পয়সা ধরা হয় না)
function useSent(total, count) {
  const [sent, setSent] = useState('');
  const [show, setShow] = useState(false);
  const v = parseTk(sent);
  const err = !v ? 'কত টাকা পাঠিয়েছেন সেটা লিখুন।'
    : Math.trunc(v) < Math.trunc(total)
      ? `আপনি ৳${bnNum(total)}-এর অর্ডার বেছেছেন, কিন্তু পাঠিয়েছেন ৳${bnNum(v)}। ${count > 1 ? 'কিছু অর্ডারের টিক তুলে দিন, যাতে মোট টাকা পাঠানো টাকার সমান বা কম হয়।' : 'পুরো টাকা ছাড়া জমা দেওয়া যাবে না।'}`
      : '';
  const extra = v ? Math.trunc(v) - Math.trunc(total) : 0;
  const field = (
    <div>
      <label htmlFor="pay-sent">কত টাকা পাঠিয়েছেন</label>
      <input id="pay-sent" name="sent" inputMode="decimal" autoComplete="off" placeholder="যেমন: ১৫০০" value={sent}
        onChange={(e) => setSent(e.target.value)} onBlur={() => sent && setShow(true)} aria-invalid={show && !!err} />
      {show && err ? <div className="alert err" role="alert" style={{ margin: '8px 0 0' }}>{err}</div>
        : !err && extra >= 1 ? <small className="muted">বাড়তি ৳{bnNum(extra)} SMS-এ মিললে আপনার ব্যালেন্সে জমা হবে।</small> : null}
    </div>
  );
  return { field, err, setShow };
}
// ফর্ম জমা: ভুল থাকলে আটকায়; সার্ভারের ত্রুটিতে লেখা তথ্য মুছে যায় না
const submitWith = (act, sent) => (e) => {
  e.preventDefault();
  if (sent?.err) { sent.setShow(true); document.getElementById('pay-sent')?.focus(); return; }
  const fd = new FormData(e.currentTarget);
  startTransition(() => act(fd));
};

// due orders with checkboxes -> one payment ("একসাথে পেমেন্ট"); also used for a single order
// কাস্টমারের পেমেন্ট পাতার ৩ ধাপের ফর্ম
export function PaySteps({ orders, pay }) {
  const [s, act, busy] = useActionState(payOrders, null);
  const [sel, setSel] = useState(() => new Set(orders.map((o) => o.id)));
  const total = useMemo(() => orders.filter((o) => sel.has(o.id)).reduce((a, o) => a + o.remaining, 0), [sel, orders]);
  const toggle = (id) => { const x = new Set(sel); x.has(id) ? x.delete(id) : x.add(id); setSel(x); };
  const sent = useSent(total, sel.size);
  if (s?.ok) return <div className="ps-done"><b>✓</b><h2>পেমেন্ট জমা হয়েছে</h2><p>{s.ok}</p><a href="/payments" className="btn">ঠিক আছে</a></div>;
  return (
    <form onSubmit={submitWith(act, sent)} className="ps">
      <section className="ps-step">
        <h2><span>১</span>কোন অর্ডারের টাকা দেবেন</h2>
        {orders.map((o) => (
          <label key={o.id} className={`ps-ord ${sel.has(o.id) ? 'on' : ''}`}>
            <input type="checkbox" checked={sel.has(o.id)} onChange={() => toggle(o.id)} />
            <span className="ps-ord-t"><b>অর্ডার #{bnNum(o.order_no)}</b><small>{o.service_name}{o.page_name ? ` · ${o.page_name}` : ''}{o.pay_later && o.due_date ? ` · শেষ তারিখ ${new Date(o.due_date).toLocaleDateString('bn-BD')}` : ''}</small></span>
            <b>৳{bnNum(o.remaining)}</b>
          </label>
        ))}
        {[...sel].map((id) => <input key={id} type="hidden" name="order_id" value={id} />)}
        <div className="ps-sum"><span>মোট পাঠাবেন</span><b>৳{bnNum(total)}</b></div>
      </section>
      <section className="ps-step">
        <h2><span>২</span>টাকা পাঠান ও তথ্য দিন</h2>
        <PayMethod pay={pay} noLabel />
        {sent.field}
      </section>
      <section className="ps-step ps-last">
        <h2><span>৩</span>জমা দিন</h2>
        <label>নোট <span className="muted">(ঐচ্ছিক)</span></label><input name="note" />
        <Msg s={s} />
        <button className="ps-submit" disabled={busy || sel.size === 0}>{busy ? 'জমা হচ্ছে…' : `৳${bnNum(total)} জমা দিন`}</button>
        <small className="muted">SMS মিলে গেলে কয়েক সেকেন্ডেই যাচাই হয়ে যাবে।</small>
      </section>
    </form>
  );
}

export function PayTogether({ orders, pay, admin, single, balance = 0 }) {
  const [s, act, busy] = useActionState(payOrders, null);
  const [sel, setSel] = useState(() => new Set(orders.map((o) => o.id)));
  const total = useMemo(() => orders.filter((o) => sel.has(o.id)).reduce((a, o) => a + o.remaining, 0), [sel, orders]);
  const sent = useSent(total, single ? 1 : sel.size);
  // অ্যাডমিন: কাস্টমারের ব্যালেন্স এই পেমেন্টে ব্যবহার
  const [useBal, setUseBal] = useState(false);
  const [balTxt, setBalTxt] = useState('');
  const [onlyBal, setOnlyBal] = useState(false);
  useEffect(() => { if (s?.ok) { setUseBal(false); setBalTxt(''); setOnlyBal(false); } }, [s]);
  if (!orders.length) return <><Msg s={s} /><p className="muted">পরিশোধের মতো কোনো বকেয়া নেই। 🎉</p></>;
  const toggle = (id) => { const x = new Set(sel); x.has(id) ? x.delete(id) : x.add(id); setSel(x); };
  const r2 = (x) => Math.round(x * 100) / 100;
  const max = r2(Math.min(balance, total));
  const balOn = !!admin && useBal && max > 0;
  const typed = balTxt.trim() === '' ? max : parseTk(balTxt);
  const balErr = balOn && (!typed || typed > max + 0.001) ? `১ থেকে ৳${bnNum(max)}-এর মধ্যে লিখুন।` : '';
  const fromBal = balOn && !balErr ? typed : 0;
  const rest = r2(total - fromBal);
  const cashPart = !balOn || (rest > 0.009 && !onlyBal);
  return (
    <form onSubmit={submitWith(act, admin ? null : sent)}>
      <Msg s={s} />
      {!single && (
        <div className="list" style={{ marginBottom: 12 }}>
          {orders.map((o) => (
            <label key={o.id} className="row" style={{ cursor: 'pointer', fontWeight: 400 }}>
              <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <input type="checkbox" checked={sel.has(o.id)} onChange={() => toggle(o.id)} style={{ width: 'auto' }} />
                <span><b>#{o.order_no}</b> · {o.service_name}{o.page_name ? ` · ${o.page_name}` : ''}{!admin && o.pay_later && o.due_date ? <span className="muted"> · শেষ তারিখ {new Date(o.due_date).toLocaleDateString('bn-BD')}</span> : null}</span>
              </span>
              <b>৳{bnNum(o.remaining)}</b>
            </label>
          ))}
        </div>
      )}
      {orders.filter((o) => sel.has(o.id)).map((o) => <input key={o.id} type="hidden" name="order_id" value={o.id} />)}
      <div className="price-box" style={{ marginTop: 0 }}>{single ? 'পরিশোধ বাকি' : 'নির্বাচিত মোট'}: <b>৳{bnNum(total)}</b></div>
      {admin && balance > 0.009 && (
        <div className={`pr-use ${balOn ? 'on' : ''}`}>
          <label className="pr-chk"><input type="checkbox" checked={useBal} onChange={(e) => setUseBal(e.target.checked)} disabled={max <= 0} /><span><b>ব্যালেন্স থেকে নিন</b><small>কাস্টমারের ব্যালেন্সে আছে ৳{bnNum(balance)}</small></span></label>
          {balOn && <>
            <label htmlFor="pr-bal-amt">ব্যালেন্স থেকে কত টাকা? <span className="muted">(ফাঁকা রাখলে ৳{bnNum(max)})</span></label>
            <input id="pr-bal-amt" value={balTxt} onChange={(e) => setBalTxt(e.target.value)} inputMode="decimal" autoComplete="off" aria-invalid={!!balErr} />
            {balErr && <div className="alert err" role="alert">{balErr}</div>}
            <input type="hidden" name="wallet" value={fromBal || ''} />
            {rest > 0.009 && !balErr && <label className="pr-chk"><input type="checkbox" checked={onlyBal} onChange={(e) => setOnlyBal(e.target.checked)} /><span><b>এখন শুধু ব্যালেন্স কাটুন</b><small>বাকি ৳{bnNum(rest)} বকেয়া থাকবে</small></span></label>}
            {onlyBal && <input type="hidden" name="wallet_only" value="1" />}
            {!balErr && <div className="pr-sum"><span>ব্যালেন্স থেকে <b>৳{bnNum(fromBal)}</b></span><span>{onlyBal ? 'বকেয়া থাকবে' : 'আরও নিতে হবে'} <b>৳{bnNum(rest)}</b></span></div>}
          </>}
        </div>
      )}
      {cashPart && <>
        {admin && <><label>কত টাকা পেয়েছেন? <span className="muted">(ফাঁকা রাখলে {balOn ? `বাকি ৳${bnNum(rest)}` : 'পুরো টাকা'})</span></label><input name="amount" inputMode="decimal" /></>}
        <PayMethod pay={pay} admin={admin} />
      </>}
      {!admin && sent.field}
      <label>নোট <span className="muted">(ঐচ্ছিক)</span></label><input name="note" />
      <button className="btn block" disabled={busy || total <= 0 || !!balErr}>{busy ? 'জমা হচ্ছে…' : admin ? 'পেমেন্ট রেকর্ড করুন' : 'পেমেন্ট জমা দিন'}</button>
    </form>
  );
}

export function WalletPay({ orderId, balance }) {
  const [s, act, busy] = useActionState(payWithWallet, null);
  return (
    <form action={act} style={{ marginTop: 8 }}>
      <Msg s={s} /><input type="hidden" name="order_id" value={orderId} />
      <button className="btn ghost block" disabled={busy}>ওয়ালেট (৳{bnNum(balance)}) দিয়ে পরিশোধ করুন</button>
    </form>
  );
}

export function WithdrawForm({ max, balance, cut = 0 }) {
  const [s, act, busy] = useActionState(requestWithdraw, null);
  return (
    <form action={act}>
      <Msg s={s} />
      {cut > 0 && (
        <div className="wd-cut">
          <div><span>ব্যালেন্স</span><b>৳{bnNum(balance)}</b></div>
          <div><span>তুলতে পারবেন সর্বোচ্চ</span><b>৳{bnNum(max)}</b></div>
          <div className="c"><span>বিশেষ রেটের ছাড় বাদ</span><b>৳{bnNum(cut)}</b></div>
          <p>আপনি বিশেষ (কম) রেটে সার্ভিস পেয়েছেন। টাকা তুলে নিলে সেই ছাড় থাকে না, তাই মূল রেট অনুযায়ী হিসাব হয়। নতুন অর্ডারে ব্যালেন্স ব্যবহার করলে পুরো ৳{bnNum(balance)}-ই কাজে লাগবে।</p>
        </div>
      )}
      <label>কত টাকা তুলবেন? <span className="muted">(সর্বোচ্চ ৳{bnNum(max)})</span></label><input name="amount" inputMode="decimal" />
      <label>কোথায় নেবেন</label>
      <select name="method"><option value="bkash">বিকাশ</option><option value="nagad">নগদ</option><option value="rocket">রকেট</option><option value="bank">ব্যাংক</option></select>
      <label>নম্বর / অ্যাকাউন্ট</label><input name="account" placeholder="01XXXXXXXXX" />
      <label>নোট <span className="muted">(ঐচ্ছিক)</span></label><input name="note" />
      <button className="btn block" disabled={busy || max <= 0}>অনুরোধ পাঠান</button>
    </form>
  );
}
