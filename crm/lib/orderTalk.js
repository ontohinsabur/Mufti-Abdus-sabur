// একটি অর্ডার নিয়ে সাপোর্ট আলোচনা: যে আলোচনার বিষয় এই অর্ডার, বা যেকোনো বার্তায় এই অর্ডার উল্লেখ আছে
export async function orderTickets(supabase, orderId) {
  const [{ data: a }, { data: m }] = await Promise.all([
    supabase.from('support_tickets').select('id').eq('order_id', orderId),
    supabase.from('support_messages').select('ticket_id').eq('order_id', orderId),
  ]);
  const ids = [...new Set([...(a || []).map((x) => x.id), ...(m || []).map((x) => x.ticket_id)])];
  if (!ids.length) return [];
  const { data } = await supabase.from('support_tickets').select('*').in('id', ids).order('last_message_at', { ascending: false });
  return data || [];
}
