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
function Logo({ size = 44 }) {
  return (
    <svg viewBox="0 0 180 180" width={size} height={size} aria-hidden="true">
      <rect x="8" y="8" width="164" height="164" rx="30" fill="#080F3D" />
      <path d={LOGO_M} fill="#fff" transform="translate(-7 0) scale(.82 1)" />
      <rect x="42" y="133" width="96" height="10" rx="5" fill="#2867F6" />
    </svg>
  );
}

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
  return (
    <div className="au">
      <header className="au-top">
        <a href={SITE} className="au-brand" aria-label="Mufti Abdus Sabur">
          <Logo size={40} />
          <span><b>MUFTI ABDUS SABUR</b><small>CRM · কাস্টমার পোর্টাল</small></span>
        </a>
        <a href={SITE} className="au-site">ওয়েবসাইটে যান ↗</a>
      </header>

      <main className="au-main">
        <section className="au-side">
          <span className="au-tag">muftiabdussabur.com</span>
          <h2>ফেসবুক বুস্টিং ও অ্যাড সেবার নিজস্ব কাস্টমার পোর্টাল</h2>
          <p>এক জায়গা থেকে অর্ডার দিন, এড চলার অবস্থা দেখুন আর সব পেমেন্টের হিসাব রাখুন।</p>
          <ul>
            <li><i>🚀</i><span><b>সহজ অর্ডার</b>পোস্টের লিংক দিন, বাজেট বেছে নিন, ব্যস</span></li>
            <li><i>📊</i><span><b>লাইভ অবস্থা</b>কোন এড চলছে, কবে শেষ হবে সব দেখুন</span></li>
            <li><i>🧾</i><span><b>স্বচ্ছ হিসাব</b>ইনভয়েস, পেমেন্ট আর ওয়ালেট এক জায়গায়</span></li>
            <li><i>🔒</i><span><b>নিরাপদ</b>আপনার তথ্য শুধু আপনিই দেখতে পারেন</span></li>
          </ul>
        </section>

        <section className="au-box">
          <div className="au-head">
            <Logo size={56} />
            <h1>{reg ? 'নতুন অ্যাকাউন্ট খুলুন' : 'আবার স্বাগতম'}</h1>
            <p>{reg ? 'অর্ডার, পেমেন্ট আর হিসাব দেখতে রেজিস্ট্রেশন করুন।' : 'আপনার অর্ডার ও হিসাব দেখতে লগইন করুন।'}</p>
          </div>

          <form onSubmit={submit} className="au-form">
            {err && <div className="alert err">{err}{fix && <> <button type="button" className="btn sm" style={{ marginTop: 8 }} onClick={() => { setF({ ...f, email: fix }); setErr(''); setFix(''); }}>হ্যাঁ, {fix} ব্যবহার করুন</button></>}</div>}
            {ok && <div className="alert ok">{ok}</div>}

            <GoogleButton register={reg} onError={setErr}
              fallback={<button type="button" className="btn block ghost au-gbtn" onClick={google}>Google দিয়ে {reg ? 'রেজিস্ট্রেশন' : 'লগইন'}</button>} />
            <div className="au-or"><span>অথবা ইমেইল দিয়ে</span></div>

            {reg && <>
              <label>আপনার নাম</label><input value={f.name} onChange={set('name')} autoComplete="name" placeholder="পুরো নাম" />
              <label>মোবাইল নম্বর</label><input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="01XXXXXXXXX" />
            </>}
            <label>ইমেইল</label>
            <input type="email" value={f.email} onChange={set('email')} autoComplete="email" required placeholder="you@example.com" />
            <div className="au-lbl">
              <label>পাসওয়ার্ড</label>
              {!reg && <a href="#" onClick={(e) => { e.preventDefault(); reset(); }}>পাসওয়ার্ড ভুলে গেছেন?</a>}
            </div>
            <div className="au-pw">
              <input type={show ? 'text' : 'password'} value={f.password} onChange={set('password')} autoComplete={reg ? 'new-password' : 'current-password'} required minLength={6} placeholder={reg ? 'কমপক্ষে ৬ অক্ষর' : '••••••••'} />
              <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}>{show ? 'লুকান' : 'দেখুন'}</button>
            </div>
            <button className="btn block au-submit" disabled={busy}>{busy ? 'অপেক্ষা করুন…' : reg ? 'রেজিস্ট্রেশন করুন' : 'লগইন'}</button>

            <p className="au-switch">
              {reg ? <>আগেই অ্যাকাউন্ট আছে? <Link href="/login">লগইন করুন</Link></>
                   : <>নতুন গ্রাহক? <Link href="/register">অ্যাকাউন্ট খুলুন</Link></>}
            </p>
          </form>
          <p className="au-help">সমস্যা হচ্ছে? <a href={WHATSAPP} target="_blank" rel="noopener noreferrer">💬 WhatsApp-এ যোগাযোগ করুন</a></p>
        </section>
      </main>

      <footer className="au-foot">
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
  );
}
