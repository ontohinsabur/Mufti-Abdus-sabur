// এখন লাইভে থাকা CRM-এর সংস্করণ (components/AppLife.js মিলিয়ে দেখে)
export const dynamic = 'force-dynamic';
export function GET() {
  return Response.json({ v: process.env.NEXT_PUBLIC_APP_VERSION }, { headers: { 'Cache-Control': 'no-store' } });
}
