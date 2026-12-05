import { isStaff } from '@/lib/perms';
// SMS লেনদেনের CSV (Excel-এ খোলা যায়) — পাতার একই ফিল্টার মেনে
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/supabase/server';
import { loadSms } from '@/lib/smsQuery';
import { SMS_PROVIDER, SMS_TYPE } from '@/lib/sms';

export const dynamic = 'force-dynamic';
const cell = (v) => {
  const s = v === null || v === undefined ? '' : String(v);
  const safe = /^[=+\-@]/.test(s) ? "'" + s : s; // spreadsheet formula injection থেকে রক্ষা
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export async function GET(req) {
  const { supabase, profile } = await getSession();
  if (!isStaff(profile)) return new NextResponse('Forbidden', { status: 403 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { rows } = await loadSms(supabase, sp, 10000);
  const head = ['Date', 'Time', 'Provider', 'Type', 'Amount (BDT)', 'TrxID', 'Number', 'Fee', 'Balance', 'Manual'];
  const lines = [head.join(',')];
  rows.forEach((x) => {
    const d = new Date(x.sms_at);
    const date = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
    const time = d.toLocaleTimeString('en-GB', { timeZone: 'Asia/Dhaka', hour12: false });
    lines.push([date, time, SMS_PROVIDER[x.provider], SMS_TYPE[x.txn_type], x.amount, x.trx_id, x.counterparty, x.fee, x.balance, x.manual ? 'yes' : ''].map(cell).join(','));
  });
  const name = `sms-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
  return new NextResponse('﻿' + lines.join('\r\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"` },
  });
}
