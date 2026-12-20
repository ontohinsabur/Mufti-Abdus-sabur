'use client';
import { useActionState, useState } from 'react';
import Link from 'next/link';
import { editOrder } from '@/app/orders/edit-actions';
import { GOALS, SVC, WEBSITE_ORDER, linkKind, splitNote } from '@/lib/orderExtras';

const money = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const toEn = (s) => String(s).replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d));

// "এড রানিং"-এর আগ পর্যন্ত অর্ডার এডিট — পেজ, লিংক, বাজেট, সময়, উদ্দেশ্য ও নোট
export default function EditOrderForm({ order: o, pages, moneyLocked, back }) {
  const [s, act, busy] = useActionState(editOrder, null);
  const init = splitNote(o.customer_note);
  const isAd = o.pricing_type === 'per_usd';
  const goals = GOALS[o.service_id];
  const [pageId, setPageId] = useState(o.page_id || '');
  const [newPage, setNewPage] = useState('');
  const [budget, setBudget] = useState(o.budget_usd != null ? String(Number(o.budget_usd)) : '');
  const [days, setDays] = useState(o.duration_days != null ? String(o.duration_days) : '');
  const [goal, setGoal] = useState(init.goal);
  const [pixel, setPixel] = useState(init.pixel);
  const total = (Number(budget) || 0) * Number(o.rate_bdt_per_usd || 0);
  const changed = isAd && (Number(budget) !== Number(o.budget_usd) || Number(days) !== Number(o.duration_days));

  return (
    <form action={act} className="card eo">
      {s?.err && <div className="alert err">{s.err}</div>}
      <input type="hidden" name="id" value={o.id} />
      <input type="hidden" name="service_id" value={o.service_id} />
      <input type="hidden" name="back" value={back} />

      {isAd && (<>
        <label>ফেসবুক পেজ <span className="req">*</span></label>
        <select name="page_id" value={pageId} onChange={(e) => setPageId(e.target.value)}>
          {pages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          <option value="">+ নতুন পেজ</option>
        </select>
        {!pageId && <input name="page_name" value={newPage} onChange={(e) => setNewPage(e.target.value)} placeholder="নতুন পেজের নাম" />}

        <label>{linkKind(o.service_id) === 'page' ? 'ফেসবুক পেজের লিংক' : 'ফেসবুক পোস্টের লিংক'} <span className="req">*</span></label>
        <input name="post_url" defaultValue={o.post_url || ''} inputMode="url" placeholder="https://facebook.com/..." />

        <div className="eo-grid">
          <div>
            <label>বাজেট (ডলার) <span className="req">*</span></label>
            <input name="budget_usd" value={budget} onChange={(e) => setBudget(toEn(e.target.value))} inputMode="decimal" disabled={moneyLocked} />
          </div>
          <div>
            <label>কতদিন চলবে <span className="req">*</span></label>
            <input name="duration_days" value={days} onChange={(e) => setDays(toEn(e.target.value))} inputMode="numeric" disabled={moneyLocked} />
          </div>
        </div>
        {moneyLocked
          ? (<><input type="hidden" name="budget_usd" value={o.budget_usd} /><input type="hidden" name="duration_days" value={o.duration_days} />
              <p className="muted eo-note">🔒 পেমেন্ট জমা হয়ে যাওয়ায় বাজেট ও সময় এখান থেকে বদলানো যাবে না। বদলাতে চাইলে <Link href={`/support/new?o=${o.id}`}>সাপোর্টে মেসেজ দিন</Link>।</p></>)
          : changed && <p className="eo-total">নতুন মোট: <b>{money(total)}</b> <span className="muted">(আগে {money(o.total_bdt)})</span></p>}
      </>)}

      {goals && (<>
        <label>উদ্দেশ্য কি? <span className="req">*</span></label>
        <select name="goal" value={goal} onChange={(e) => setGoal(e.target.value)}>
          <option value="" disabled>— বেছে নিন —</option>
          {goals.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </>)}
      {o.service_id === SVC.sale && goal === WEBSITE_ORDER && (<>
        <label>ওয়েবসাইটে পিক্সেল ও Conversion API সেটআপ করা আছে কিনা? <span className="req">*</span></label>
        <select name="pixel" value={pixel} onChange={(e) => setPixel(e.target.value)}>
          <option value="" disabled>— বেছে নিন —</option>
          <option value="yes">হ্যাঁ, আছে</option>
          <option value="no">না</option>
        </select>
        {pixel === 'no' && <div className="alert warn">আগে ওয়েবসাইটে পিক্সেল ও Conversion API সেটআপ করে নিন, অথবা আমাদের সাপোর্টে মেসেজ করুন।</div>}
      </>)}
      {o.service_id === SVC.pageSetup && (
        <div className="eo-grid">
          <div><label>পেইজের নাম <span className="muted">(ঐচ্ছিক)</span></label><input name="setup_page_name" defaultValue={init.pageName} maxLength={120} /></div>
          <div><label>ক্যাটাগরি <span className="muted">(ঐচ্ছিক)</span></label><input name="setup_category" defaultValue={init.category} maxLength={120} /></div>
        </div>
      )}

      <label>অর্ডার নোট <span className="muted">(ঐচ্ছিক)</span></label>
      <textarea name="note" rows={3} defaultValue={init.note} />

      <div className="eo-actions">
        <Link href={back} className="btn ghost">বাতিল</Link>
        <button className="btn" disabled={busy || pixel === 'no' && goal === WEBSITE_ORDER}>{busy ? 'সেভ হচ্ছে…' : 'পরিবর্তন সেভ করুন'}</button>
      </div>
    </form>
  );
}
