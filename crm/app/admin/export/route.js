import { NextResponse } from 'next/server';
import { getSession } from '@/lib/supabase/server';
import { can } from '@/lib/perms';

// সব ডেটা CSV (Excel-এ বাংলা ঠিক দেখাতে BOM সহ)
const dt = (d) => (d ? new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', hour12: false }) : '');
const cell = (v) => { const s = v == null ? '' : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const ST = { pending: 'অপেক্ষমাণ', accepted: 'গৃহীত', running: 'এড রানিং', off: 'অফ', completed: 'সম্পন্ন', cancelled: 'বাতিল', submitted: 'যাচাই বাকি', verified: 'যাচাই', rejected: 'বাতিল', approved: 'অনুমোদিত' };

async function all(q) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await q().range(from, from + 999);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export async function GET(req) {
  const { supabase, user, profile } = await getSession();
  if (!user || !can(profile, 'settings')) return new NextResponse('Forbidden', { status: 403 });
  const t = new URL(req.url).searchParams.get('t') || 'orders';
  const P = 'profiles!orders_customer_id_fkey(full_name, email, phone)';
  let head = [], rows = [];
  if (t === 'orders') {
    const d = await all(() => supabase.from('orders').select(`*, ${P}`).order('order_no'));
    head = ['অর্ডার #', 'তারিখ', 'কাস্টমার', 'ইমেইল', 'মোবাইল', 'সার্ভিস', 'পেজ', 'বাজেট ($)', 'দিন', 'রেট', 'মোট (৳)', 'পরিশোধ (৳)', 'বাকি (৳)', 'অবস্থা', 'পেমেন্ট', 'এড শুরু', 'এড শেষ', 'ইনভয়েস', 'পোস্ট', 'কাস্টমারের নোট', 'অ্যাডমিন নোট'];
    rows = d.map((o) => [o.order_no, dt(o.created_at), o.profiles?.full_name, o.profiles?.email, o.profiles?.phone, o.service_name, o.page_name, o.budget_usd, o.duration_days, o.rate_bdt_per_usd, o.total_bdt, o.paid_amount,
      o.total_bdt == null || o.status === 'cancelled' ? 0 : Math.max(0, o.total_bdt - o.paid_amount), ST[o.status] || o.status, o.payment_status, dt(o.run_start), dt(o.run_end), o.invoice_no, o.post_url, o.customer_note, o.admin_note]);
  } else if (t === 'payments') {
    const d = await all(() => supabase.from('payments').select('*, profiles!payments_customer_id_fkey(full_name, email), payment_allocations(amount, orders(order_no))').order('payment_no'));
    head = ['পেমেন্ট #', 'তারিখ', 'কাস্টমার', 'ইমেইল', 'পরিমাণ (৳)', 'মাধ্যম', 'প্রেরক', 'TrxID', 'অবস্থা', 'যাচাই হয়েছে', 'অর্ডার', 'নোট'];
    rows = d.map((p) => [p.payment_no, dt(p.created_at), p.profiles?.full_name, p.profiles?.email, p.amount, p.method, p.sender, p.trx_id, ST[p.status] || p.status, dt(p.verified_at),
      (p.payment_allocations || []).map((a) => `#${a.orders?.order_no}:${a.amount}`).join(' '), [p.customer_note, p.admin_note].filter(Boolean).join(' | ')]);
  } else if (t === 'customers') {
    const d = await all(() => supabase.from('profiles').select('*').eq('role', 'customer').order('created_at'));
    head = ['নাম', 'ইমেইল', 'মোবাইল', 'হোয়াটসঅ্যাপ', 'অবস্থা', 'যোগ দিয়েছেন', 'ট্যাগ', 'Pay Later', 'লিমিট', 'নোট'];
    rows = d.map((c) => [c.full_name, c.email, c.phone, c.whatsapp, ST[c.status] || c.status, dt(c.created_at), (c.tags || []).join(', '), c.pay_later_enabled ? 'হ্যাঁ' : 'না', c.pay_later_limit, c.note]);
  } else if (t === 'wallet') {
    const d = await all(() => supabase.from('wallet_tx').select('*, profiles!wallet_tx_customer_id_fkey(full_name, email)').order('created_at'));
    head = ['তারিখ', 'কাস্টমার', 'ইমেইল', 'ধরন', 'পরিমাণ (৳)', 'নোট'];
    rows = d.map((w) => [dt(w.created_at), w.profiles?.full_name, w.profiles?.email, w.type, w.amount, w.note]);
  } else if (t === 'reviews') {
    const d = await all(() => supabase.from('order_reviews').select('*, profiles(full_name, email), orders(order_no, service_name)').order('created_at'));
    head = ['তারিখ', 'কাস্টমার', 'অর্ডার #', 'সার্ভিস', 'তারকা', 'মন্তব্য'];
    rows = d.map((r) => [dt(r.created_at), r.profiles?.full_name || r.profiles?.email, r.orders?.order_no, r.orders?.service_name, r.rating, r.comment]);
  } else return new NextResponse('Not found', { status: 404 });
  const csv = '﻿' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  const day = new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);
  return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="mas-${t}-${day}.csv"`, 'Cache-Control': 'no-store' } });
}
