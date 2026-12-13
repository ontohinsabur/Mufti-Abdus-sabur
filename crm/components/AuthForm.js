'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import GoogleButton from '@/components/GoogleButton';
import { WHATSAPP } from '@/lib/config';
import { emailProblem, bdPhone } from '@/lib/contact';

const SITE = 'https://muftiabdussabur.com';
const LOGO_M = 'M45 119V53h24v9c8-9 18-13 31-13 14 0 24 5 30 15 9-10 21-15 36-15 25 0 39 15 39 42v28h-25V92c0-15-6-22-18-22-13 0-21 9-21 24v25h-25V92c0-15-6-22-18-22-13 0-21 9-21 24v25z';
function Logo({ size = 44, glow = false }) {
  return (
    <span className={`ax-logo ${glow ? 'glow' : ''}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 180 180" width={size} height={size} aria-hidden="true">
        <defs><linearGradient id="axg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0B1650" /><stop offset="1" stopColor="#050A2E" /></linearGradient></defs>
        <rect x="4" y="4" width="172" height="172" rx="40" fill="url(#axg)" />
        <rect x="4.5" y="4.5" width="171" height="171" rx="39.5" fill="none" stroke="rgba(255,255,255,.12)" />
        <g transform="translate(90 90) scale(.66) translate(-90 -90)">
          <path d={LOGO_M} fill="#fff" transform="translate(-7 0) scale(.82 1)" />
          <rect x="42" y="133" width="96" height="10" rx="5" fill="#2867F6" />
        </g>
      </svg>
    </span>
  );
}
const ic = (d) => <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const I = {
  mail: ic(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>),
  lock: ic(<><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>),
  user: ic(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>),
  phone: ic(<><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></>),
  eye: ic(<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>),
  eyeOff: ic(<><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>),
  ext: ic(<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />),
  rocket: ic(<><path d="M5 15c-1.5 1.5-2 4-2 6 2 0 4.5-.5 6-2M9 18l-3-3 9-9c2-2 5-3 6-3 0 1-1 4-3 6z" /><circle cx="15" cy="9" r="1.5" /></>),
  chart: ic(<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />),
  bill: ic(<><path d="M6 2h9l5 5v15H6z" /><path d="M14 2v6h6M9 13h7M9 17h5" /></>),
  shield: ic(<><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" /></>),
};
const FEAT = [['rocket', 'b', 'সহজ অর্ডার', 'লিংক দিন, বাজেট বাছুন — ব্যস'], ['chart', 'g', 'লাইভ অবস্থা', 'কোন এড চলছে, কবে শেষ'], ['bill', 'y', 'স্বচ্ছ হিসাব', 'ইনভয়েস, পেমেন্ট, ব্যালেন্স'], ['shield', 'v', 'নিরাপদ', 'আপনার তথ্য শুধু আপনার']];

const MSG = {
  'Invalid login credentials': 'ইমেইল বা পাসওয়ার্ড ভুল হয়েছে।',
  'Email not confirmed': 'আপনার ইমেইল এখনো নিশ্চিত করা হয়নি। ইমেইলে পাঠানো লিংকে চাপুন।',
  'User already registered': 'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। লগইন করুন।',
  'Database error saving new user': 'এই ইমেইল দিয়ে অ্যাকাউন্ট খোলা যাবে না। আপনার আসল ইমেইল দিন (যেমন Gmail)।',
};
const bn = (m) => MSG[m] || (m?.includes('Password') ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' : m);

export default function AuthForm({ mode }) {
  const router = useRouter();
  const supabase = createClient();
  const [f, setF] = useState({ name: '', phone: '', email: '', password: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [fix, setFix] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault(); setErr(''); setOk(''); setFix(''); setBusy(true);
    try {
      if (mode === 'register') {
        if (!f.name.trim()) throw new Error('আপনার নাম লিখুন।');
        const phone = bdPhone(f.phone);
        if (!phone) throw new Error('সঠিক ১১ ডিজিটের মোবাইল নম্বর লিখুন (যেমন 01XXXXXXXXX)।');
        const ep = emailProblem(f.email);
        if (ep) { if (ep.fix) setFix(ep.fix); throw new Error(ep.msg); }
        const { data, error } = await supabase.auth.signUp({
          email: f.email.trim(), password: f.password,
          options: { data: { full_name: f.name.trim(), phone }, emailRedirectTo: `${location.origin}/auth/callback` },
        });
        if (error) throw error;
        if (!data.session) { setOk('অ্যাকাউন্ট খোলা হয়েছে! আপনার ইমেইলে একটি লিংক পাঠানো হয়েছে, সেটায় চেপে ইমেইল নিশ্চিত করুন।'); return; }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
        if (error) throw error;
      }
      router.replace('/'); router.refresh();
    } catch (e2) { setErr(bn(e2.message)); } finally { setBusy(false); }
  }

  async function google() {
    setErr('');
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/auth/callback` } });
    if (error) setErr('Google দিয়ে লগইন এখনো চালু করা হয়নি। ইমেইল দিয়ে চেষ্টা করুন।');
  }

  async function reset() {
    setErr(''); setOk('');
    if (!f.email.trim()) { setErr('আগে আপনার ইমেইল লিখুন, তারপর এখানে চাপুন।'); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(f.email.trim(), { redirectTo: `${location.origin}/auth/callback?next=/profile` });
    if (error) setErr(bn(error.message)); else setOk('পাসওয়ার্ড বদলানোর লিংক আপনার ইমেইলে পাঠানো হয়েছে।');
  }

  const reg = mode === 'register';
  const year = new Date().getFullYear();
  const Feats = ({ cls }) => (
    <div className={cls}>
      {FEAT.map(([k, t, b, d]) => <div key={k}><span className={`ax-fi ${t}`}>{I[k]}</span><span><b>{b}</b><small>{d}</small></span></div>)}
    </div>
  );
  return (
    <div className="ax">
      <section className="ax-side">
        <a href={SITE} className="ax-brand light" aria-label="Mufti Abdus Sabur"><Logo size={46} /><span><b>MUFTI ABDUS SABUR</b><small>CRM · কাস্টমার পোর্টাল</small></span></a>
        <div className="ax-pitch">
          <span className="ax-tag">ফেসবুক বুস্টিং ও অ্যাড সেবা</span>
          <h2>আপনার সব এড, অর্ডার আর হিসাব — এক জায়গায়</h2>
          <p>পোস্টের লিংক দিয়ে অর্ডার দিন, এড চলার অবস্থা লাইভ দেখুন, বিকাশ/নগদে পেমেন্ট করে ইনভয়েস নিন।</p>
          <Feats cls="ax-feats on-blue" />
        </div>
        <p className="ax-copy">© {year} <a href={SITE}>muftiabdussabur.com</a> · <a href={`${SITE}/privacy-policy/`}>প্রাইভেসি</a> · <a href={`${SITE}/terms-and-conditions/`}>শর্তাবলি</a></p>
      </section>

      <div className="ax-right">
        <header className="ax-top">
          <a href={SITE} className="ax-brand" aria-label="Mufti Abdus Sabur"><Logo size={38} /><span><b>MUFTI ABDUS SABUR</b><small>কাস্টমার পোর্টাল</small></span></a>
          <a href={SITE} className="ax-site">ওয়েবসাইট {I.ext}</a>
        </header>
        <main className="ax-main">
          <section className="ax-card">
            <div className="ax-head">
              <Logo size={68} glow />
              <h1>{reg ? 'নতুন অ্যাকাউন্ট খুলুন' : 'আবার স্বাগতম'}</h1>
              <p>{reg ? '১ মিনিটে রেজিস্ট্রেশন করে অর্ডার দেওয়া শুরু করুন' : 'আপনার অর্ডার ও হিসাব দেখতে লগইন করুন'}</p>
            </div>
            <nav className="ax-tabs" aria-label="লগইন বা রেজিস্ট্রেশন">
              <Link href="/login" className={reg ? '' : 'on'} aria-current={reg ? undefined : 'page'}>লগইন</Link>
              <Link href="/register" className={reg ? 'on' : ''} aria-current={reg ? 'page' : undefined}>নতুন অ্যাকাউন্ট</Link>
            </nav>
            <form onSubmit={submit} className="ax-form">
              {err && <div className="alert err">{err}{fix && <> <button type="button" className="btn sm" style={{ marginTop: 8 }} onClick={() => { setF({ ...f, email: fix }); setErr(''); setFix(''); }}>হ্যাঁ, {fix} ব্যবহার করুন</button></>}</div>}
              {ok && <div className="alert ok">{ok}</div>}
              <GoogleButton register={reg} onError={setErr}
                fallback={<button type="button" className="btn block ghost au-gbtn" onClick={google}>Google দিয়ে {reg ? 'রেজিস্ট্রেশন' : 'লগইন'}</button>} />
              <div className="au-or"><span>অথবা ইমেইল দিয়ে</span></div>
              {reg && <>
                <label htmlFor="ax-name">আপনার নাম</label>
                <div className="ax-in">{I.user}<input id="ax-name" value={f.name} onChange={set('name')} autoComplete="name" placeholder="পুরো নাম" /></div>
                <label htmlFor="ax-phone">মোবাইল নম্বর</label>
                <div className="ax-in">{I.phone}<input id="ax-phone" value={f.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" /></div>
                <small className="ax-hint">হোয়াটসঅ্যাপে অর্ডারের আপডেট পাঠাতে লাগবে</small>
              </>}
              <label htmlFor="ax-email">ইমেইল</label>
              <div className="ax-in">{I.mail}<input id="ax-email" type="email" value={f.email} onChange={set('email')} autoComplete="email" required placeholder="you@gmail.com" /></div>
              <div className="au-lbl">
                <label htmlFor="ax-pw">পাসওয়ার্ড</label>
                {!reg && <a href="#" onClick={(e) => { e.preventDefault(); reset(); }}>পাসওয়ার্ড ভুলে গেছেন?</a>}
              </div>
              <div className="ax-in">{I.lock}<input id="ax-pw" type={show ? 'text' : 'password'} value={f.password} onChange={set('password')} autoComplete={reg ? 'new-password' : 'current-password'} required minLength={6} placeholder={reg ? 'কমপক্ষে ৬ অক্ষর' : '••••••••'} />
                <button type="button" className="ax-eye" onClick={() => setShow(!show)} aria-label={show ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}>{show ? I.eyeOff : I.eye}</button></div>
              {reg && <p className="ax-terms">রেজিস্ট্রেশন করে আপনি <a href={`${SITE}/terms-and-conditions/`}>শর্তাবলি</a> ও <a href={`${SITE}/privacy-policy/`}>প্রাইভেসি পলিসি</a> মেনে নিচ্ছেন।</p>}
              <button className="ax-submit" disabled={busy}>{busy ? 'অপেক্ষা করুন…' : reg ? 'অ্যাকাউন্ট খুলুন' : 'লগইন করুন'}</button>
              <p className="au-switch">
                {reg ? <>আগেই অ্যাকাউন্ট আছে? <Link href="/login">লগইন করুন</Link></>
                     : <>নতুন গ্রাহক? <Link href="/register">অ্যাকাউন্ট খুলুন</Link></>}
              </p>
            </form>
          </section>
          <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="ax-help">
            <img src="/wa-icon.png" alt="" width="34" height="34" />
            <span><b>{reg ? 'রেজিস্ট্রেশনে' : 'লগইনে'} সমস্যা?</b><small>হোয়াটসঅ্যাপে মেসেজ দিন</small></span>
            <em aria-hidden="true">›</em>
          </a>
          {!reg && <div className="ax-more"><h2>এই পোর্টালে যা পাবেন</h2><Feats cls="ax-feats" /></div>}
        </main>
        <footer className="ax-foot">
          <nav>
            <a href={SITE}>হোম</a>
            <a href={`${SITE}/services/`}>সেবাসমূহ</a>
            <a href={`${SITE}/privacy-policy/`}>প্রাইভেসি পলিসি</a>
            <a href={`${SITE}/terms-and-conditions/`}>শর্তাবলি</a>
            <a href={`${SITE}/contact/`}>যোগাযোগ</a>
          </nav>
          <p>© {year} <a href={SITE}>muftiabdussabur.com</a> · সর্বস্বত্ব সংরক্ষিত</p>
        </footer>
      </div>
    </div>
  );
}
