import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { SUPABASE_URL, SUPABASE_KEY } from '@/lib/config';

const PUBLIC = ['/login', '/register', '/auth', '/manifest.webmanifest', '/icon', '/sw.js', '/offline', '/share', '/api/version', '/ting.wav', '/fonts/', '/api/sms', '/api/telegram'];

export async function proxy(request) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // getClaims() checks the login token locally (no round trip to Supabase Auth
  // when the project signs tokens with asymmetric keys) and refreshes it when needed.
  // Pages still run the full getUser() check once, via getSession().
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims?.sub ? { id: data.claims.sub } : null;
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC.some((p) => path.startsWith(p));
  if (!user && !isPublic) {
    const url = request.nextUrl.clone(); url.pathname = '/login'; return NextResponse.redirect(url);
  }
  if (user && (path === '/login' || path === '/register')) {
    const url = request.nextUrl.clone(); url.pathname = '/'; return NextResponse.redirect(url);
  }
  return response;
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|jpg|webp|ico|wav|mp3|woff2)$).*)'] };
