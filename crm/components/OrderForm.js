'use client';
import { useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { placeOrder } from '@/app/orders/actions';
import { bnNum, usd } from '@/lib/format';
import PayTiles from '@/components/PayTiles';
import { CustomerPicker } from '@/components/OrderPickers';
import { FbEmbed } from '@/components/OrderBits';
import { SVC, GOALS, WEBSITE_ORDER, linkKind, splitNote } from '@/lib/orderExtras';
import { WHATSAPP } from '@/lib/config';
import { useOrderDraft, DraftBar } from '@/components/OrderDraft';

const NEW = '__new__';
const FRESH_MS = 3 * 86400000;
const BUDGETS = [5, 10, 20, 50, 100];
const DAYS = [3, 5, 7, 10, 15, 30];
const money = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const shortUrl = (u) => u.replace(/^https?:\/\/(www\.|web\.|m\.)?/, '').slice(0, 32) + (u.length > 40 ? '…' : '');

const I = (d) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">{d}</svg>;
const SICON = {
  [SVC.adCampaign]: I(<path d="M3 11v2l13 5V6L3 11zM16 9a3 3 0 0 1 0 6M7 13l1 6h3l-1-5" />),
  [SVC.sale]: I(<><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2 3h3l2.5 12h11L21 7H6" /></>),
  [SVC.promotion]: I(<path d="M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" />),
  [SVC.pageSetup]: I(<><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>),
  [SVC.pixel]: I(<><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h7v7h-7z" /></>),
};
const ROCKET = I(<><path d="M5 15c-1.5 1.5-2 4-2 6 2 0 4.5-.5 6-2M9 18l-3-3 9-9c2-2 5-3 6-3 0 1-1 4-3 6z" /><circle cx="15" cy="9" r="1.5" /></>);

const CHEV = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>;
const TICK = <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>;

// সার্ভিস ড্রপডাউন — বন্ধ থাকলে বাছাই করা সার্ভিস এক লাইনে; চাপলে আইকন, বিবরণ ও দামসহ তালিকা
function ServiceCards({ services, value, onChange, priceOf }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const off = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', esc); };
  }, [open]);
  const cur = services.find((s) => s.id === value);
  return (
    <div className={`nf-dd ${open ? 'open' : ''}`} ref={box}>
      <button type="button" className="nf-dd-btn" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        {cur ? <span className="nf-svc-i">{SICON[cur.id] || ROCKET}</span> : <span className="nf-svc-i">{ROCKET}</span>}
        <span className="nf-dd-t"><b>{cur ? cur.name : 'সার্ভিস বেছে নিন'}</b><small>{cur ? [priceOf(cur), cur.description].filter(Boolean).join(' · ') : 'চাপ দিয়ে তালিকা খুলুন'}</small></span>
        <span className="nf-dd-chev">{CHEV}</span>
      </button>
      {open && (
        <div className="nf-dd-list" role="listbox" aria-label="সার্ভিস">
          {services.map((s) => {
            const on = s.id === value;
            return (
              <button type="button" key={s.id} role="option" aria-selected={on} className={on ? 'on' : ''} onClick={() => { onChange(s.id); setOpen(false); }}>
                <span className="nf-svc-i">{SICON[s.id] || ROCKET}</span>
                <span className="nf-dd-t"><b>{s.name}</b>{s.description && <small>{s.description}</small>}</span>
                <em>{priceOf(s)}</em>
                <span className="nf-dd-ck">{on ? TICK : null}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Pills({ list, value, onPick, fmt, other }) {
  return (
    <div className="nf-pills">
      {list.map((v) => <button type="button" key={v} className={String(value) === String(v) ? 'on' : ''} onClick={() => onPick(String(v))}>{fmt(v)}</button>)}
      {other}
    </div>
  );
}

function Sec({ n, title, sub, children }) {
  return (
    <section className="of-sec">
      <div className="of-sec-h"><span>{n}</span><div><h3>{title}</h3>{sub && <small>{sub}</small>}</div></div>
      {children}
    </section>
  );
}

export default function OrderForm({ services, pages, rates, access, pay, summary, summaries = {}, posts = {}, notes = {}, initial = {}, admin = false, customers = [], customerId, draftUser, offerDraft = true }) {
  const [state, act, busy] = useActionState(placeOrder, null);
  const topRef = useRef(null);
  const [cust, setCust] = useState(initial.customer_id || customerId || '');
  const [svcId, setSvcId] = useState(initial.service_id || services[0]?.id || '');
  const [pageId, setPageId] = useState(initial.page_id || (pages.length ? pages[0].id : NEW));
  const [newPage, setNewPage] = useState(initial.page_id ? '' : initial.page_name || '');
  const [post, setPost] = useState(initial.post_url || '');
  const [budget, setBudget] = useState(initial.budget_usd ? String(initial.budget_usd) : '');
  const [days, setDays] = useState(initial.duration_days ? String(initial.duration_days) : '');
  const init = splitNote(initial.customer_note);
  const [note, setNote] = useState(init.note);
  const [goal, setGoal] = useState(init.goal);
  const [pixel, setPixel] = useState(init.pixel);
  const [setupName, setSetupName] = useState(init.pageName);
  const [setupCat, setSetupCat] = useState(init.category);
  const [accessYes, setAccessYes] = useState(null);
  const [preview, setPreview] = useState(null);
  const [copied, setCopied] = useState('');
  const [useWallet, setUseWallet] = useState(false);
  const [payMode, setPayMode] = useState(admin ? '' : 'now');
  const [payErr, setPayErr] = useState(false);
  const [noteOpen, setNoteOpen] = useState(!!init.note);
  const [sheet, setSheet] = useState(false);
  const [payNow, setPayNow] = useState(false);
  const [tab, setTab] = useState('order');
  const [tried, setTried] = useState(false);
  const [offline, setOffline] = useState(false);
  const keepPage = useRef({ cust: false, post: false }); // খসড়া ফেরানোর সময় বাছাই করা পেজ যেন না বদলায়
  const budgetRef = useRef(null), daysRef = useRef(null);

  const svc = services.find((s) => s.id === svcId);
  const isAd = svc?.pricing_type === 'per_usd';
  const goals = GOALS[svcId];
  const pageLink = linkKind(svcId) === 'page';
  const pixelNo = svcId === SVC.sale && goal === WEBSITE_ORDER && pixel === 'no';
  const custPages = admin ? pages.filter((p) => p.customer_id === cust) : pages;
  const page = custPages.find((p) => p.id === pageId);
  const accessFresh = page?.access_confirmed_at && Date.now() - new Date(page.access_confirmed_at).getTime() < FRESH_MS;
  const needAccess = isAd && !admin && !accessFresh;
  const prevPosts = (admin ? posts[cust] : posts.me) || [];
  const prevNotes = (admin ? notes[cust] : notes.me) || [];
  const sm = admin ? summaries[cust] : summary;

  const draft = useOrderDraft({
    user: draftUser || customerId, offer: offerDraft, failed: state?.err ? state : null,
    values: { cust, svcId, svcName: svc?.name, pageId, pageName: pageId === NEW ? newPage : page?.name, post, budget, days, note, goal, pixel, setupName, setupCat },
    watch: [post, budget, days, note, setupName, setupCat],
    onRestore: (d) => {
      const c = admin ? (customers.some((x) => x.id === d.cust) ? d.cust : '') : cust;
      const known = pages.some((p) => p.id === d.pageId && (!admin || p.customer_id === c));
      keepPage.current = { cust: c !== cust, post: !!d.post && d.post !== post };
      setCust(c);
      if (services.some((x) => x.id === d.svcId)) setSvcId(d.svcId);
      setPageId(known ? d.pageId : NEW); setNewPage(known ? '' : d.pageName || '');
      setPost(d.post || ''); setBudget(d.budget || ''); setDays(d.days || '');
      setNote(d.note || ''); if (d.note) setNoteOpen(true);
      setGoal(d.goal || ''); setPixel(d.pixel || ''); setSetupName(d.setupName || ''); setSetupCat(d.setupCat || '');
    },
  });

  useEffect(() => { if (keepPage.current.cust) { keepPage.current.cust = false; return; } if (admin && !custPages.find((p) => p.id === pageId)) setPageId(custPages[0]?.id || NEW); }, [cust]); // eslint-disable-line
  useEffect(() => { setAccessYes(null); }, [pageId]);
  useEffect(() => { if (payMode) setPayErr(false); }, [payMode]);
  useEffect(() => { if (goals && goal && !goals.includes(goal)) setGoal(''); }, [svcId]); // eslint-disable-line
  useEffect(() => {
    if (!state?.err) return;
    setTab(/পেমেন্ট|নম্বর|ট্রানজেকশন|TrxID|লিমিট|ব্যালেন্স|মাধ্যম|টাকা/i.test(state.err) ? 'pay' : 'order');
    topRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state]);

  // price preview (the server recalculates — this is only for display)
  const rate = useMemo(() => {
    if (!svc) return null;
    const r = rates?.[(admin ? cust + ':' : '') + svc.id];
    if (svc.pricing_type === 'per_usd') return Number(r?.rate_bdt_per_usd || svc.rate_bdt_per_usd || 0);
    if (svc.pricing_type === 'fixed_bdt') return Number(r?.fixed_price_bdt || svc.fixed_price_bdt || 0);
    return null;
  }, [svc, rates, cust, admin]);
  const priceOf = (sv) => {
    const r = rates?.[(admin ? cust + ':' : '') + sv.id];
    if (sv.pricing_type === 'per_usd') { const v = Number(r?.rate_bdt_per_usd || sv.rate_bdt_per_usd || 0); return v ? `৳${bnNum(v)} / ডলার` : ''; }
    if (sv.pricing_type === 'fixed_bdt') { const v = Number(r?.fixed_price_bdt || sv.fixed_price_bdt || 0); return v ? `৳${bnNum(v)}` : ''; }
    return 'কোটেশন';
  };
  const total = isAd ? (Number(budget) || 0) * (rate || 0) : rate;
  const minErr = isAd && Number(days) > 0 && Number(budget) > 0 && Number(budget) < Number(days);
  const priced = svc?.pricing_type !== 'quote' && rate;
  const wallet = Number(sm?.wallet || 0);
  const fromWallet = useWallet ? Math.min(wallet, total || 0) : 0;
  const rest = Math.max(0, (total || 0) - fromWallet);

  // auto-detect page from the post link
  const timer = useRef();
  useEffect(() => {
    clearTimeout(timer.current);
    const keep = keepPage.current.post; keepPage.current.post = false;
    if (!/^https?:\/\/[^\s]*(facebook\.com|fb\.watch|fb\.com|instagram\.com)\//i.test(post.trim())) { setPreview(null); return; }
    timer.current = setTimeout(async () => {
      try {
        const r = await fetch('/api/link-preview?url=' + encodeURIComponent(post.trim()));
        const d = await r.json();
        setPreview(d.title || d.image ? d : { embed: true, ...d });
        if (d.page_name && !keep) {
          const hit = custPages.find((p) => p.name.trim().toLowerCase() === d.page_name.trim().toLowerCase());
          if (hit) setPageId(hit.id); else { setPageId(NEW); setNewPage(d.page_name); }
        }
      } catch { setPreview({ embed: true }); }
    }, 600);
  }, [post]); // eslint-disable-line

  const s1 = !!svc && (!goals || !!goal) && !pixelNo && (!admin || !!cust);
  const s2 = !isAd || (Number(budget) > 0 && Number(days) > 0 && !minErr && !!post.trim() && (pageId !== NEW || !!newPage.trim()));
  const daily = isAd && Number(budget) > 0 && Number(days) > 0 ? Number(budget) / Number(days) : null;
  const paste = async () => { try { const t = await navigator.clipboard.readText(); if (t) setPost(t.trim()); } catch {} };
  const copy = async (txt, k) => { try { await navigator.clipboard.writeText(txt); setCopied(k); setTimeout(() => setCopied(''), 1500); } catch {} };
  // অর্ডার নোট — বিজ্ঞাপনে বিবরণের শেষে, অন্য সেবায় প্রথম অংশের শেষে (দুই ক্ষেত্রেই পেমেন্টের ঠিক আগে)
  const noteField = (
    <div className="of-field full">
      {noteOpen ? (<>
        <span className="of-lbl">অর্ডার নোট <em>(ঐচ্ছিক)</em></span>
        <textarea name="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="কাস্টম অডিয়েন্স / এলাকা / বয়স / গ্রেটিং মেসেজ / FAQ / অন্যান্য তথ্য" autoFocus={!init.note && !prevNotes.length} />
      </>) : <button type="button" className="nf-addnote" onClick={() => setNoteOpen(true)}>＋ নোট যোগ করুন <small>(অডিয়েন্স, এলাকা, বয়স, গ্রেটিং মেসেজ…)</small></button>}
      {prevNotes.length > 0 && (<>
        <small className="of-help nt-h">আগের নোট — চাপলে বসে যাবে</small>
        <div className="nt-chips">
          {prevNotes.map((x) => {
            const on = note.trim() === x.text;
            return (
              <button type="button" key={x.text} className={on ? 'on' : ''} aria-pressed={on} title={x.text} onClick={() => { setNote(x.text); setNoteOpen(true); }}>
                <span>{on ? '✓ ' : ''}{x.text}</span>
                <small>{bnNum(x.count)} বার ব্যবহার · শেষ: {new Date(x.last).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' })}</small>
              </button>
            );
          })}
        </div>
      </>)}
    </div>
  );
  // Pay Later কাস্টমার: লিমিট শেষ হলে অর্ডার না পাঠিয়ে বকেয়া পরিশোধের তাকিদ
  const avail = Number(sm?.available_credit || 0);
  const overLimit = !admin && payMode === 'later' && rest > 0 && rest > avail + 0.009;
  // দুই ট্যাব: ১ অর্ডার, ২ পেমেন্ট (কোটেশনের সার্ভিসে ট্যাব নেই)
  const tabs = !!priced;
  const missing = [
    admin && !cust && 'কাস্টমার', !svc && 'সার্ভিস', goals && !goal && 'উদ্দেশ্য',
    svcId === SVC.sale && goal === WEBSITE_ORDER && pixel !== 'yes' && 'পিক্সেল সেটআপ',
    isAd && !(Number(budget) > 0) && 'বাজেট', isAd && !(Number(days) > 0) && 'দিন', minErr && 'দৈনিক কমপক্ষে $১',
    isAd && !post.trim() && (pageLink ? 'পেজের লিংক' : 'পোস্টের লিংক'), isAd && pageId === NEW && !newPage.trim() && 'পেজের নাম',
  ].filter(Boolean);
  const goPay = (e) => {
    e?.preventDefault?.();
    if (missing.length) { setTried(true); topRef.current?.scrollIntoView({ behavior: 'smooth' }); return; }
    setTried(false); setTab('pay'); topRef.current?.scrollIntoView({ behavior: 'smooth' });
  };
  const goOrder = (e) => { e?.preventDefault?.(); setTab('order'); topRef.current?.scrollIntoView({ behavior: 'smooth' }); };
  const onSubmit = (e) => {
    if (tabs && tab === 'order') { e.preventDefault(); goPay(); return; }
    if (priced && rest > 0 && !payMode) { e.preventDefault(); setPayErr(true); return; }
    if (overLimit) { e.preventDefault(); setSheet(true); return; }
    if (!navigator.onLine) { e.preventDefault(); setOffline(true); topRef.current?.scrollIntoView({ behavior: 'smooth' }); return; }
    setOffline(false); draft.markSent();
  };
  const showOrder = !tabs || tab === 'order', showPay = !tabs || tab === 'pay';
  const hide = (v) => (v ? undefined : { display: 'none' });
  let n = 0; const no = () => (++n).toLocaleString('bn-BD');

  return (
    <form action={act} onSubmit={onSubmit} className="of nf" ref={topRef}>
      {tabs && (
        <div className="ot-tabs" role="tablist" aria-label="অর্ডার ফর্ম">
          <button type="button" role="tab" aria-selected={tab === 'order'} className={tab === 'order' ? 'on' : missing.length ? '' : 'done'} onClick={goOrder}>{tab === 'pay' ? '✓ ' : ''}১ অর্ডার</button>
          <button type="button" role="tab" aria-selected={tab === 'pay'} className={tab === 'pay' ? 'on' : ''} onClick={goPay}>২ পেমেন্ট{missing.length ? ' 🔒' : ''}</button>
        </div>
      )}
      <DraftBar draft={draft} ordersHref={admin ? '/admin/orders' : '/orders'} />
      {offline && <div className="alert err">ইন্টারনেট সংযোগ নেই, অর্ডার পাঠানো হয়নি। সংযোগ ফিরলে আবার চাপুন।</div>}
      {state?.err && <div className="alert err">{state.err}</div>}
      {tried && tab === 'order' && missing.length > 0 && <div className="alert warn">পেমেন্টে যাওয়ার আগে পূরণ করুন: {missing.join(', ')}</div>}

      <div className="ot-pane" style={hide(showOrder)}>

      <Sec n={no()} title="অর্ডারের তথ্য" sub={admin ? 'কাস্টমার ও সার্ভিস বেছে নিন' : 'কোন সার্ভিস নেবেন বেছে নিন'}>
        <div className="of-grid">
          {admin && (
            <div className="of-field full">
              <span className="of-lbl">কাস্টমার <span className="req">*</span></span>
              <CustomerPicker customers={customers} value={cust} onChange={setCust} summary={summaries[cust]} />
              <input type="hidden" name="customer_id" value={cust} />
            </div>
          )}
          <div className="of-field full">
            <span className="of-lbl">সার্ভিস <span className="req">*</span></span>
            <ServiceCards services={services} value={svcId} onChange={setSvcId} priceOf={priceOf} />
            <input type="hidden" name="service_id" value={svcId} />
            {admin && <small className="of-help">কাস্টমারের নিজস্ব রেট থাকলে সেটাই আগে ধরা হয়।</small>}
          </div>
          {goals && (
            <div className="of-field full">
              <span className="of-lbl">উদ্দেশ্য কি? <span className="req">*</span></span>
              <div className="nf-goals">{goals.map((g) => <button type="button" key={g} className={goal === g ? 'on' : ''} aria-pressed={goal === g} onClick={() => setGoal(g)}>{g}</button>)}</div>
              <input type="hidden" name="goal" value={goal} />
            </div>
          )}
          {svcId === SVC.sale && goal === WEBSITE_ORDER && (
            <div className="of-field full">
              <span className="of-lbl">আপনার ওয়েবসাইটে পিক্সেল ও Conversion API সেটআপ করা আছে কিনা? <span className="req">*</span></span>
              <div className="choice">
                <button type="button" className={`btn ok ${pixel === 'yes' ? 'on' : ''}`} onClick={() => setPixel('yes')}>হ্যাঁ, আছে</button>
                <button type="button" className={`btn ghost ${pixel === 'no' ? 'on' : ''}`} onClick={() => setPixel('no')}>না</button>
              </div>
              <input type="hidden" name="pixel" value={pixel} />
              {pixelNo && (
                <div className="alert warn" style={{ marginTop: 8 }}>
                  আগে ওয়েবসাইটে পিক্সেল ও Conversion API সেটআপ করে নিন, অথবা আমাদের সাপোর্টে মেসেজ করুন।
                  <div className="copy" style={{ marginTop: 8, flexWrap: 'wrap' }}>
                    <a className="btn sm" href={WHATSAPP} target="_blank" rel="noopener noreferrer">সাপোর্টে মেসেজ করুন</a>
                    {services.some((x) => x.id === SVC.pixel) && <button type="button" className="btn sm ghost" onClick={() => setSvcId(SVC.pixel)}>পিক্সেল সেটআপ অর্ডার করুন</button>}
                  </div>
                </div>
              )}
            </div>
          )}
          {svcId === SVC.pageSetup && (<>
            <div className="of-field">
              <span className="of-lbl">পেইজের নাম লিখুন <em>(ঐচ্ছিক)</em></span>
              <input name="setup_page_name" value={setupName} onChange={(e) => setSetupName(e.target.value)} maxLength={120} placeholder="যেমন: আমার দোকান" />
            </div>
            <div className="of-field">
              <span className="of-lbl">ক্যাটাগরি লিখুন <em>(ঐচ্ছিক)</em></span>
              <input name="setup_category" value={setupCat} onChange={(e) => setSetupCat(e.target.value)} maxLength={120} placeholder="যেমন: পোশাক, খাবার, সেবা" />
            </div>
            <small className="of-help full">আরও কিছু জানাতে চাইলে অর্ডার নোট-এ লিখুন।</small>
          </>)}
          {!isAd && noteField}
        </div>
      </Sec>

      {isAd && (
        <Sec n={no()} title="বিজ্ঞাপনের বিবরণ" sub={`বাজেট, সময়, ${pageLink ? 'পেজের' : 'পোস্টের'} লিংক ও নোট`}>
          <div className="of-grid">
            <div className="of-field">
              <span className="of-lbl">কত ডলারের বিজ্ঞাপন? <span className="req">*</span></span>
              <Pills list={BUDGETS} value={budget} onPick={setBudget} fmt={(b) => `$${bnNum(b)}`} />
              <input ref={budgetRef} name="budget_usd" value={budget} onChange={(e) => setBudget(e.target.value)} inputMode="decimal" placeholder="অন্য পরিমাণ লিখুন (ডলার)" className="nf-custom" />
              {rate ? <b className="of-rate">প্রতি ডলার {money(rate)}</b> : null}
            </div>
            <div className="of-field">
              <span className="of-lbl">কতদিন চলবে? <span className="req">*</span></span>
              <Pills list={DAYS} value={days} onPick={setDays} fmt={(d) => `${bnNum(d)} দিন`} />
              <input ref={daysRef} name="duration_days" value={days} onChange={(e) => setDays(e.target.value)} inputMode="numeric" placeholder="অন্য দিন সংখ্যা লিখুন" className="nf-custom" />
            </div>
            {daily != null && !minErr && <div className="nf-daily full"><span>দৈনিক প্রায় <b>${daily.toFixed(2)}</b></span><span>Meta-র নিয়ম: দিনে কমপক্ষে $১ ✓</span></div>}
            {minErr && <div className="alert warn full">Meta-র নিয়মে প্রতিদিন কমপক্ষে ১ ডলার লাগে। {bnNum(days)} দিনের জন্য কমপক্ষে {usd(days)} দিন।</div>}

            <div className="of-field">
              <span className="of-lbl">{pageLink ? 'ফেসবুক পেজের লিংক' : 'ফেসবুক পোস্টের লিংক'} <span className="req">*</span></span>
              <div className="nf-url"><input name="post_url" value={post} onChange={(e) => setPost(e.target.value)} placeholder="https://www.facebook.com/..." inputMode="url" />
                <button type="button" onClick={paste} className="nf-paste">পেস্ট</button></div>
              <small className="of-help">{pageLink ? 'আপনার Facebook পেজের URL দিন।' : 'Facebook Post, Reel বা Video URL দিন।'}</small>
              {prevPosts.length > 0 && (<>
                <small className="of-help">আগের লিংক:</small>
                <div className="of-prev">{prevPosts.map((u) => <button type="button" key={u} className={post === u ? 'on' : ''} onClick={() => setPost(u)} title={u}>{shortUrl(u)}</button>)}</div>
              </>)}
            </div>
            <div className="of-field">
              <span className="of-lbl">লিংকের প্রিভিউ</span>
              {preview?.embed || (preview && !preview.image) ? (
                <div className="of-preview-embed">
                  {preview.title && <b>{preview.title}</b>}
                  <FbEmbed url={preview.canonical || post.trim()} video={preview.video} small />
                  <a href={post} target="_blank" rel="noopener noreferrer">{pageLink ? 'পেজ খুলুন ↗' : 'পোস্ট খুলুন ↗'}</a>
                </div>
              ) : preview ? (
                <div className="of-preview">
                  {preview.image && <img src={preview.image} alt="" referrerPolicy="no-referrer" />}
                  <div><b>{preview.title || 'পোস্ট'}</b><small>{(preview.description || '').slice(0, 120)}</small>
                    <a href={post} target="_blank" rel="noopener noreferrer">{pageLink ? 'পেজ খুলুন ↗' : 'পোস্ট খুলুন ↗'}</a></div>
                </div>
              ) : <div className="of-preview empty">লিংক দিলে এখানে প্রিভিউ ও {pageLink ? 'পেজ' : 'পোস্ট'} খোলার লিংক দেখা যাবে।</div>}
            </div>

            <div className="of-field full">
              <span className="of-lbl">ফেসবুক পেজ</span>
              {custPages.length > 0 && custPages.length <= 8 && (
                <div className="nf-pages">
                  {custPages.map((p) => <button type="button" key={p.id} className={pageId === p.id ? 'on' : ''} aria-pressed={pageId === p.id} onClick={() => setPageId(p.id)}><i>f</i>{p.name}</button>)}
                  <button type="button" className={`add ${pageId === NEW ? 'on' : ''}`} onClick={() => setPageId(NEW)}>＋ নতুন পেজ</button>
                </div>
              )}
              <div className="of-select" style={custPages.length > 0 && custPages.length <= 8 ? { display: 'none' } : undefined}>
                <span className="of-select-f" aria-hidden="true">f</span>
                <select value={pageId || ''} onChange={(e) => setPageId(e.target.value)} aria-label="ফেসবুক পেজ">
                  <option value="" disabled>— পেজ বেছে নিন{custPages.length ? ` (${custPages.length.toLocaleString('bn-BD')}টি)` : ''} —</option>
                  {custPages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  <option value={NEW}>➕ নতুন পেজ যোগ করুন</option>
                </select>
              </div>
              <input type="hidden" name="page_id" value={pageId === NEW ? '' : pageId} />
              {pageId === NEW && <input name="page_name" value={newPage} onChange={(e) => setNewPage(e.target.value)} placeholder="ফেসবুক পেজের নাম লিখুন (পরের বার তালিকায় থাকবে)" style={{ marginTop: 8 }} />}
              <small className="of-help">{pageLink ? 'পেজের' : 'পোস্টের'} লিংক দিলে পেজ নিজে থেকেই বাছাই হয়ে যায়।</small>
            </div>

            {!admin && pageId !== NEW && accessFresh && <div className="alert ok full">✔ এই পেজের এক্সেস দেওয়া আছে বলে নিশ্চিত করেছেন।</div>}
            {needAccess && (
              <div className="price-box full">
                <b style={{ fontSize: '1rem' }}>এই পেজে আমাদের এক্সেস দিয়েছেন? <small className="muted" style={{ fontWeight: 500 }}>(ঐচ্ছিক)</small></b>
                <small className="muted">উত্তর না দিলেও অর্ডার দেওয়া যাবে। এক্সেস দেওয়া থাকলে এড দ্রুত চালু করা যায়।</small>
                <div className="choice">
                  <button type="button" className={`btn ok ${accessYes === true ? 'on' : ''}`} onClick={() => setAccessYes(true)}>হ্যাঁ</button>
                  <button type="button" className={`btn ghost ${accessYes === false ? 'on' : ''}`} onClick={() => setAccessYes(false)}>না</button>
                </div>
                {accessYes === false && (
                  <div style={{ marginTop: 10 }}>
                    <p className="muted">এড চালাতে আপনার পেজে আমাদের এক্সেস দরকার। {access?.link || access?.business_portfolio_id ? 'নিচের আইডিতে আপনার পেজের এক্সেস দিন, তারপর "হ্যাঁ" চাপুন।' : 'কোন আইডিতে এক্সেস দেবেন, সেটা আমরা হোয়াটসঅ্যাপে জানিয়ে দেবো। এখন অর্ডার দিয়ে রাখতে পারেন।'}</p>
                    {access?.link && (<><label>এক্সেস লিংক</label>
                      <div className="copy"><input readOnly value={access.link} /><button type="button" className="btn sm" onClick={() => copy(access.link, 'l')}>{copied === 'l' ? 'কপি হয়েছে' : 'কপি'}</button></div></>)}
                    {access?.business_portfolio_id && (<><label>Business Portfolio ID</label>
                      <div className="copy"><input readOnly value={access.business_portfolio_id} /><button type="button" className="btn sm" onClick={() => copy(access.business_portfolio_id, 'b')}>{copied === 'b' ? 'কপি হয়েছে' : 'কপি'}</button></div></>)}
                    {(access?.link || access?.business_portfolio_id) && <ol className="muted" style={{ paddingLeft: 18 }}>
                      <li>ফেসবুকে আপনার পেজের Settings → <b>Page access</b> খুলুন।</li>
                      {access?.business_portfolio_id ? <li><b>Add partner</b> চেপে উপরের Business Portfolio ID বসান।</li> : <li><b>Add New</b> চেপে লিংকের আইডিটা খুঁজে নিন।</li>}
                      <li>বিজ্ঞাপন (Ads) এর অনুমতি চালু করে সেভ করুন।</li>
                    </ol>}
                  </div>
                )}
                <input type="hidden" name="access_yes" value={accessYes ? '1' : ''} />
              </div>
            )}
            {noteField}
          </div>
        </Sec>
      )}

      </div>

      <div className="ot-pane" style={hide(showPay)}>
      {tabs && (
        <button type="button" className="ot-sum" onClick={goOrder}>
          <span><b>{[svc?.name, goal].filter(Boolean).join(' · ')}</b>
            <small>{[admin && customers.find((c) => c.id === cust)?.full_name, isAd && Number(budget) > 0 ? `$${bnNum(budget)} × ${bnNum(days || 0)} দিন` : null, isAd && (pageId === NEW ? newPage : page?.name), note.trim() && 'নোট আছে'].filter(Boolean).join(' · ')}</small></span>
          <em>বদলান</em>
        </button>
      )}
      {!priced ? (
        <section className="of-sec">
          <input type="hidden" name="pay_mode" value="none" />
          <div className="price-box" style={{ marginTop: 0 }}>এই সেবার দাম আলোচনা করে ঠিক হবে। {admin ? 'অর্ডারটি কোটেশন হিসেবে তৈরি হবে।' : 'অর্ডার দিলে আমরা যোগাযোগ করব।'}</div>
        </section>
      ) : (
        <Sec n={no()} title="পেমেন্ট" sub={admin ? 'টাকা পেয়ে থাকলে মাধ্যম বেছে নিন, না পেলে বাকি রাখুন' : sm?.pay_later_enabled ? 'আপনার জন্য Pay Later চালু আছে' : 'পুরো টাকা পরিশোধ করে অর্ডার নিশ্চিত করুন'}>
          {wallet > 0 && (
            <label className="of-wallet">
              <input type="checkbox" name="use_wallet" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} />
              <span><b>ব্যালেন্স থেকে কাটুন ({admin ? 'কাস্টমারের' : 'আপনার'} ব্যালেন্স {money(wallet)})</b>
                <small>টিক দেওয়া থাকলে অর্ডারের দাম থেকে আগে ব্যালেন্সের টাকা কাটা হবে, শুধু বাকিটা পেমেন্ট করতে হবে।</small></span>
            </label>
          )}
          {payErr && <div className="alert err">পেমেন্টের ধরন বাছুন: বাকি, Pay Later অথবা কোনো পেমেন্ট মাধ্যম।</div>}
          {rest > 0 ? (
            <PayTiles key={cust} payNow={payNow} onPayNow={setPayNow} onMode={setPayMode} pay={pay} admin={admin} payLater={!!sm?.pay_later_enabled} amount={rest} money={money}
              laterBox={sm && (admin ? (
                <div className="pt-acc later"><div>
                  <small>বাকির লিমিট {money(sm.pay_later_limit)} · বর্তমান বাকি {money(sm.due)}</small>
                  <b>আরও নেওয়া যাবে {money(sm.available_credit)}</b>
                  {rest > Number(sm.available_credit) && <small className="bad">{sm.name || 'আপনার'} বাকির লিমিট নেই, আগে পেমেন্ট করেন।</small>}
                </div></div>
              ) : <LaterInfo sm={sm} amount={rest} />)} />
          ) : <><input type="hidden" name="pay_mode" value="now" /><p className="muted">পুরো দাম ব্যালেন্স থেকে কাটা হবে।</p></>}
          <PaySummary mode={rest > 0 ? payMode : 'now'} total={total} rest={rest} fromWallet={fromWallet} isAd={isAd} budget={budget} rate={rate} />
        </Sec>
      )}

      {admin && (
        <section className="of-sec nf-opts">
          <label><input type="checkbox" name="accept_now" defaultChecked={false} /> অর্ডার হলেই "গৃহীত" করে দিন</label>
          <label><input type="checkbox" name="notify" defaultChecked /> কাস্টমারকে নোটিফিকেশন পাঠান</label>
        </section>
      )}
      </div>

      <div className="nf-bar">
        <span className="nf-bar-t">
          <small>{[admin && customers.find((c) => c.id === cust)?.full_name, svc?.name, isAd && Number(budget) > 0 ? `$${bnNum(budget)}${Number(days) > 0 ? ` × ${bnNum(days)} দিন` : ''}` : null].filter(Boolean).join(' · ') || 'সার্ভিস বেছে নিন'}</small>
          <b>{priced ? money(total) : 'কোটেশন'}</b>
        </span>
        {tabs && tab === 'pay'
          ? <button key="back" type="button" className="nf-cancel ot-back" onClick={goOrder}>‹ পেছনে</button>
          : <a href={admin ? '/admin/orders' : '/orders'} className="nf-cancel" onClick={draft.clear}>বাতিল</a>}
        {tabs && tab === 'order' ? (
          <button key="next" type="button" className="nf-go" onClick={goPay} disabled={pixelNo}>পরবর্তী: পেমেন্ট ›</button>
        ) : (
          <button key="submit" type="submit" className="nf-go" disabled={busy || (admin && !cust) || pixelNo}>
            {busy ? 'অর্ডার হচ্ছে…' : admin && !cust ? 'কাস্টমার বাছুন' : admin ? 'অর্ডার তৈরি করুন' : 'অর্ডার দিন ›'}
          </button>
        )}
      </div>
      {sheet && <DueSheet sm={sm} amount={rest} onClose={() => setSheet(false)} onPayNow={['bkash', 'nagad', 'rocket', 'bank'].some((k) => pay?.[k]?.enabled) ? () => { setSheet(false); setPayNow(true); } : null} />}
    </form>
  );
}

// Pay Later কাস্টমারের হিসাব: লিমিট, এখন বাকি, এই অর্ডার, অর্ডারের পর বাকি
function LaterInfo({ sm, amount }) {
  const limit = Number(sm.pay_later_limit || 0), due = Number(sm.due || 0), avail = Number(sm.available_credit || 0);
  const over = amount > avail + 0.009;
  const pct = (x) => (limit > 0 ? Math.max(0, Math.min(100, (x / limit) * 100)) : 0);
  return (
    <div className={`pl-box ${over ? 'over' : ''}`}>
      <div className="pl-row"><span>বাকির লিমিট</span><b>{money(limit)}</b></div>
      <div className="pl-bar" aria-hidden="true"><i style={{ width: pct(due) + '%' }} /><em style={{ width: (over ? 0 : pct(amount)) + '%' }} /></div>
      <div className="pl-row"><span>এখন বাকি আছে</span><b>{money(due)}</b></div>
      <div className="pl-row"><span>এই অর্ডার</span><b>{money(amount)}</b></div>
      <hr />
      {over ? (
        <b className="pl-bad">লিমিটে জায়গা নেই — খালি আছে মাত্র {money(avail)}। আগে বকেয়া পরিশোধ করুন।</b>
      ) : (<>
        <div className="pl-row big"><span>অর্ডারের পর মোট বাকি</span><b className="pl-v">{money(due + amount)}</b></div>
        <div className="pl-row"><span>তারপরও নেওয়া যাবে</span><b className="pl-ok">{money(Math.max(0, avail - amount))}</b></div>
      </>)}
      <small className="pl-note">বকেয়া শোধ করবেন "পেমেন্ট" পাতা থেকে।</small>
    </div>
  );
}

// লিমিট শেষ: অর্ডার দিতে চাইলে নিচ থেকে ওঠা বক্স
function DueSheet({ sm, amount, onClose, onPayNow }) {
  const limit = Number(sm?.pay_later_limit || 0), due = Number(sm?.due || 0), avail = Number(sm?.available_credit || 0);
  const need = Math.max(0, amount - avail);
  useEffect(() => { const esc = (e) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', esc); return () => document.removeEventListener('keydown', esc); }, [onClose]);
  return (
    <div className="ds-wrap" onClick={onClose}>
      <div className="ds" role="dialog" aria-modal="true" aria-labelledby="ds-t" onClick={(e) => e.stopPropagation()}>
        <span className="ds-grip" aria-hidden="true" />
        <div className="ds-h">
          <span className="ds-i" aria-hidden="true">⚠</span>
          <div><h2 id="ds-t">বাকির লিমিট শেষ</h2><small>{sm?.name || 'আপনার'} বাকির লিমিট নেই, আগে পেমেন্ট করেন।</small></div>
        </div>
        <div className="pl-box">
          <div className="pl-row"><span>বাকির লিমিট</span><b>{money(limit)}</b></div>
          <div className="pl-row"><span>এখন বকেয়া</span><b className="pl-badv">{money(due)}</b></div>
          <div className="pl-row"><span>এই অর্ডার</span><b>{money(amount)}</b></div>
          <hr />
          <div className="pl-row big"><span>অর্ডার দিতে কমপক্ষে শোধ করুন</span><b className="pl-badv">{money(need)}</b></div>
        </div>
        <a href="/payments" className="ds-go">বকেয়া পরিশোধ করুন ›</a>
        {onPayNow && <button type="button" className="ds-alt" onClick={onPayNow}>এই অর্ডারের টাকা এখনই দিন ({money(amount)})</button>}
        <button type="button" className="ds-later" onClick={onClose}>পরে করব</button>
      </div>
    </div>
  );
}

function PaySummary({ total, rest, fromWallet, isAd, budget, rate, mode }) {
  const paid = fromWallet + (mode === 'now' ? rest : 0);
  return (
    <div className="of-sum">
      <div><small>অর্ডারের মোট</small><b>{money(total)}</b>{isAd && <em>{usd(budget || 0)} × {money(rate)}</em>}</div>
      <div><small>পরিশোধ</small><b className="ok">{money(paid)}</b></div>
      <div><small>বাকি</small><b className={(total || 0) - paid > 0.009 ? 'due' : ''}>{money(Math.max(0, (total || 0) - paid))}</b></div>
    </div>
  );
}
