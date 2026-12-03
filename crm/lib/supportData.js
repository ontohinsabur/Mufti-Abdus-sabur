// সাপোর্ট আলোচনার বার্তায় উল্লেখ করা অর্ডার
export async function threadOrders(supabase, msgs, ticketOrderId) {
  const ids = [...new Set([ticketOrderId, ...(msgs || []).map((m) => m.order_id)].filter(Boolean))];
  if (!ids.length) return {};
  const { data } = await supabase.from('orders').select('id, order_no, service_name').in('id', ids);
  return Object.fromEntries((data || []).map((o) => [o.id, o]));
}
