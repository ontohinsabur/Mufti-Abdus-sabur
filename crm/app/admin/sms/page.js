import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import PrintButton from '@/components/PrintButton';
import CopyButton from '@/components/CopyButton';
import Pager, { paginate } from '@/components/Pager';
import { SMS_PROVIDER, SMS_TYPE, INCOMING, normTrx } from '@/lib/sms';
import { PERIODS, loadSms, smsTotals } from '@/lib/smsQuery';
import { bnNum, bnDate } from '@/lib/format';
import { PhonePanel, DeleteAll } from './client';
import { revokeDevice, deleteDevice, deleteSms, setAutoApprove } from './actions';

export const metadata = { title: 'SMS লেনদেন | MAS CRM' };
const money = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const PSTAT = { submitted: ['যাচাই বাকি', 'warn'], verified: ['যাচাই হয়েছে', 'ok'], rejected: ['বাতিল', 'bad'] };

export default async function AdminSms({ searchParams }) {
  const { supabase, profile } = await requireAdmin('sms');
  const sp = (await searchParams) || {};
  const [{ range, rows }, { data: devices }, { data: smsSet }] = await Promise.all([
    loadSms(supabase, sp),
    supabase.from('sms_devices').select('*').order('created_at', { ascending: false }),
    supabase.from('settings').select('value').eq('key', 'sms').maybeSingle(),
  ]);
  const auto = smsSet?.value?.auto_approve !== false;
  const t = smsTotals(rows);
  const dk = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
  const today = rows.filter((x) => dk(x.sms_at) === dk(Date.now()));

  const pg = paginate(rows, sp, 20);
  // এই পাতার SMS-গুলোর TrxID দিয়ে CRM-এর পেমেন্ট খোঁজা
  const trx = [...new Set(pg.rows.map((x) => x.trx_id))];
  const { data: pays } = trx.length
    ? await supabase.from('payments').select('id, payment_no, amount, status, trx_id, customer_id').not('trx_id', 'is', null).limit(1000)
    : { data: [] };
  const payBy = {};
  (pays || []).forEach((p) => { const k = normTrx(p.trx_id); if (trx.includes(k)) payBy[k] = p; });
  const ids = [...new Set(Object.values(payBy).map((p) => p.customer_id))];
  const { data: people } = ids.length ? await supabase.from('profiles').select('id, full_name, email').in('id', ids) : { data: [] };
  const cname = Object.fromEntries((people || []).map((c) => [c.id, c.full_name || c.email]));

  const qs = (extra) => {
    const q = new URLSearchParams();
    Object.entries({ ...sp, ...extra }).forEach(([k, v]) => { if (v && k !== 'page') q.set(k, v); });
    return q.toString();
  };

  return (
    <>
      <TopBar profile={profile} active="/admin/sms" />
      <main className="wrap">
        <div className="ph col"><h1>SMS লেনদেন</h1><span>ফোনে আসা বিকাশ · নগদ · রকেট · উপায়-এর SMS থেকে নিজে থেকে নেওয়া হিসাব</span></div>

        <div className="noprint"><PhonePanel /></div>

        <div className={`card noprint auto-card ${auto ? 'on' : ''}`}>
          <div>
            <b>{auto ? '✓ পেমেন্ট নিজে থেকে যাচাই চালু' : 'পেমেন্ট নিজে থেকে যাচাই বন্ধ'}</b>
            <small>কাস্টমারের দেওয়া TrxID, মাধ্যম (বিকাশ/নগদ/রকেট) আর টাকার পরিমাণ ফোনে আসা “টাকা এসেছে” SMS-এর সাথে হুবহু মিললে পেমেন্ট নিজে থেকে যাচাই হয় ও অর্ডার পরিশোধিত হয়। কিছু না মিললে পেমেন্ট “যাচাই বাকি”-তে থাকে, আপনি হাতে করবেন। একটি SMS একটিমাত্র পেমেন্টে ব্যবহার হয়।</small>
          </div>
          <form action={setAutoApprove}><input type="hidden" name="on" value={auto ? '0' : '1'} /><button className={`btn sm ${auto ? 'ghost' : ''}`}>{auto ? 'বন্ধ করুন' : 'চালু করুন'}</button></form>
        </div>

        <div className="tabs noprint">
          {PERIODS.map(([k, l]) => <Link key={k} href={`/admin/sms?${qs({ p: k, from: '', to: '' })}`} className={range.p === k ? 'active' : ''}>{l}</Link>)}
        </div>

        <div className="stats">
          <div className="stat"><span>মোট এসেছে</span><b className="ok">{money(t.received + t.cashin)}</b><small>Received + Cash In</small></div>
          <div className="stat"><span>মোট সেন্ড মানি</span><b>{money(t.sent)}</b></div>
          <div className="stat"><span>মোট পেমেন্ট</span><b>{money(t.payment)}</b></div>
          <div className="stat"><span>মোট ক্যাশ আউট</span><b className="warn">{money(t.cashout)}</b></div>
          <div className="stat"><span>মোট লেনদেন</span><b>{bnNum(t.count)}টি</b></div>
          <div className="stat"><span>আজকের লেনদেন</span><b>{bnNum(today.length)}টি</b><small>এসেছে {money(today.filter((x) => INCOMING.includes(x.txn_type)).reduce((a, x) => a + Number(x.amount), 0))}</small></div>
        </div>

        <section className="panel">
          <form className="sms-filter noprint">
            <input type="hidden" name="p" value="custom" />
            <input name="q" defaultValue={sp.q || ''} placeholder="TrxID, টাকা বা নম্বর খুঁজুন" />
            <select name="prov" defaultValue={sp.prov || ''}><option value="">সব মাধ্যম</option>{Object.entries(SMS_PROVIDER).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <select name="type" defaultValue={sp.type || ''}><option value="">সব ধরন</option>{Object.entries(SMS_TYPE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <input type="date" name="from" defaultValue={sp.from || ''} aria-label="শুরুর তারিখ" />
            <input type="date" name="to" defaultValue={sp.to || ''} aria-label="শেষ তারিখ" />
            <button className="btn sm">খুঁজুন</button>
            <Link href="/admin/sms" className="btn sm ghost">রিসেট</Link>
          </form>
          <div className="copy noprint" style={{ margin: '10px 0', flexWrap: 'wrap' }}>
            <a className="btn sm ghost" href={`/admin/sms/export?${qs({})}`}>⬇ CSV / Excel</a>
            <PrintButton label="⬇ PDF / প্রিন্ট" />
          </div>

          {!rows.length ? <p className="panel-empty">এই সময়ে কোনো SMS লেনদেন নেই।</p> : (
            <div className="plist">
              {pg.rows.map((x) => {
                const p = payBy[x.trx_id];
                const inc = INCOMING.includes(x.txn_type);
                const [pl, pt] = p ? PSTAT[p.status] || [p.status, 'mute'] : [];
                return (
                  <div className="pl-row sms-row" key={x.id}>
                    <span>
                      <b className={inc ? 't-ok' : ''}>{inc ? '+' : '−'}{money(x.amount)} · {SMS_PROVIDER[x.provider]} · {SMS_TYPE[x.txn_type]}</b>
                      <small className="sms-ids">TrxID <b style={{ display: 'inline' }}>{x.trx_id}</b>{x.trx_id && <CopyButton text={x.trx_id} className="sms-cp" title="TrxID কপি" size={14} />}{x.counterparty ? <> · {x.counterparty}<CopyButton text={x.counterparty} className="sms-cp" title="নম্বর কপি" size={14} /></> : ''}{x.fee ? ` · চার্জ ${money(x.fee)}` : ''}{x.manual ? ' · হাতে যোগ' : ''}</small>
                      <small>{bnDate(x.sms_at)}</small>
                      {x.payment_id && <small><span className="sms-badge ok">✓ এই SMS দিয়ে পেমেন্ট নিজে থেকে যাচাই হয়েছে</span></small>}
                      {inc && (p
                        ? <small>CRM পেমেন্ট <Link href={`/admin/customers/${p.customer_id}`}>#{p.payment_no} · {cname[p.customer_id]}</Link> · <span className={`sms-badge ${pt}`}>{pl}</span>{Math.trunc(Number(p.amount)) !== Math.trunc(Number(x.amount)) && <span className="sms-badge warn">গ্রাহক লিখেছেন {money(p.amount)}</span>}</small>
                        : <small className="muted">CRM-এ এই TrxID দিয়ে কোনো পেমেন্ট জমা পড়েনি</small>)}
                    </span>
                    <form action={deleteSms} className="noprint"><input type="hidden" name="id" value={x.id} /><button className="btn sm ghost" title="মুছুন">✕</button></form>
                  </div>
                );
              })}
            </div>
          )}
          <div className="noprint"><Pager page={pg.page} pages={pg.pages} base="/admin/sms" sp={sp} /></div>
        </section>

        <section className="panel noprint">
          <div className="panel-h"><h2>যুক্ত ফোন</h2></div>
          {!devices?.length ? <p className="panel-empty">এখনো কোনো ফোন যুক্ত হয়নি।</p> : (
            <div className="plist">
              {devices.map((d) => (
                <div className="pl-row" key={d.id}>
                  <span><b>{d.name}</b><small>যুক্ত {bnDate(d.created_at)} · শেষ যোগাযোগ {d.last_seen_at ? bnDate(d.last_seen_at) : '—'}</small></span>
                  {d.revoked
                    ? <form action={deleteDevice}><input type="hidden" name="id" value={d.id} /><em className="mute">বন্ধ</em> <button className="btn sm ghost">মুছুন</button></form>
                    : <form action={revokeDevice}><input type="hidden" name="id" value={d.id} /><button className="btn sm bad">বন্ধ করুন</button></form>}
                </div>
              ))}
            </div>
          )}
          <p className="muted" style={{ marginTop: 10 }}>ফোন হারালে বা বদলালে “বন্ধ করুন” চাপুন — সেই ফোন থেকে আর কোনো SMS জমা হবে না।</p>
          <div style={{ marginTop: 12 }}><DeleteAll /></div>
        </section>
      </main>
    </>
  );
}
