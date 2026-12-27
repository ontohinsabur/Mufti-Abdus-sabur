import { NextResponse } from 'next/server';
import { getSession } from '@/lib/supabase/server';
import { isStaff } from '@/lib/perms';
import { findPostLink } from '@/lib/shareLink';

// ফোনের Share মেনু থেকে (manifest-এর share_target): লিংকসহ অর্ডার ফর্ম খোলে।
// লগইন না থাকলে লিংকটা ১৫ মিনিট মনে রাখে; লগইনের পর app/page.js আবার এখানে পাঠায়।
const KEY = 'mas_share';
export async function GET(request) {
  const q = request.nextUrl.searchParams;
  const link = q.get('resume') ? findPostLink(request.cookies.get(KEY)?.value) : findPostLink(q.get('url'), q.get('text'), q.get('title'));
  const go = (path) => NextResponse.redirect(new URL(path, request.url), 303);
  const { user, profile } = await getSession();
  if (!user) {
    const r = go('/login');
    if (link) r.cookies.set(KEY, link, { maxAge: 900, httpOnly: true, sameSite: 'lax', secure: request.nextUrl.protocol === 'https:', path: '/' });
    return r;
  }
  const r = go((isStaff(profile) ? '/admin/orders/new' : '/orders/new') + (link ? '?post=' + encodeURIComponent(link) : '?post=none'));
  r.cookies.delete(KEY);
  return r;
}
