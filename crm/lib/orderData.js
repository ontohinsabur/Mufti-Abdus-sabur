import { rankByOrders } from '@/lib/rankCustomers';
import { splitNote } from '@/lib/orderExtras';
import { accessKey } from '@/lib/access';
// data needed by the order form
export async function loadOrderFormData(supabase, { admin, userId, workType }) {
  const svcQ = supabase.from('services').select('*').order('sort');
  const [{ data: services }, { data: setting }, { data: paySet }] = await Promise.all([
    admin ? svcQ : svcQ.eq('active', true),
    supabase.from('settings').select('value').eq('key', accessKey(workType)).maybeSingle(),
    supabase.from('settings').select('value').eq('key', 'payment').maybeSingle(),
  ]);
  let summary = null; const summaries = {};
  let pages, rates = {}, customers = [];
  if (admin) {
    const [{ data: p }, { data: r }, { data: c }] = await Promise.all([
      supabase.from('facebook_pages').select('*').eq('archived', false).order('name'),
      supabase.from('customer_rates').select('*').eq('active', true),
      supabase.from('profiles').select('id, full_name, email, phone, status, role').eq('role', 'customer').eq('status', 'approved').order('full_name'),
    ]);
    pages = p || []; customers = await rankByOrders(supabase, c);
    const sums = await Promise.all(customers.map((x) => supabase.rpc('customer_summary', { p_customer: x.id }).single()));
    customers.forEach((x, i) => { summaries[x.id] = { ...(sums[i].data || {}), name: x.full_name }; });
    (r || []).forEach((x) => { rates[`${x.customer_id}:${x.service_id}`] = x; });
  } else {
    const [{ data: p }, { data: r }] = await Promise.all([
      supabase.from('facebook_pages').select('*').eq('customer_id', userId).eq('archived', false).order('name'),
      supabase.from('customer_rates').select('*').eq('customer_id', userId).eq('active', true),
    ]);
    pages = p || [];
    (r || []).forEach((x) => { rates[x.service_id] = x; });
    summary = (await supabase.rpc('customer_summary').single()).data;
  }
  // last few post links per customer ("আগের পোস্ট লিংক")
  const pq = supabase.from('orders').select('customer_id, post_url').not('post_url', 'is', null).order('created_at', { ascending: false }).limit(admin ? 600 : 30);
  const { data: pr } = admin ? await pq : await pq.eq('customer_id', userId);
  const posts = {};
  (pr || []).forEach((x) => { const k = admin ? x.customer_id : 'me'; const a = (posts[k] ||= []); if (a.length < 3 && !a.includes(x.post_url)) a.push(x.post_url); });
  // আগের অর্ডার নোট ("আগের নোট" চিপ): প্রতি কাস্টমারের শেষ ৫টা আলাদা নোট, কতবার ও শেষ কবে
  const nq = supabase.from('orders').select('customer_id, customer_note, created_at').not('customer_note', 'is', null).order('created_at', { ascending: false }).limit(admin ? 1500 : 100);
  const { data: nr } = admin ? await nq : await nq.eq('customer_id', userId);
  const notes = {};
  (nr || []).forEach((x) => {
    const t = splitNote(x.customer_note).note.trim(); if (!t) return;
    const a = (notes[admin ? x.customer_id : 'me'] ||= []);
    const hit = a.find((n) => n.text === t);
    if (hit) hit.count += 1; else if (a.length < 5) a.push({ text: t, count: 1, last: x.created_at });
  });
  return { notes, posts, services: services || [], pages, rates, customers, access: setting?.value || {}, pay: paySet?.value || {}, summary, summaries };
}
