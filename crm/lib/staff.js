// সক্রিয় টিম সদস্য (অ্যাডমিন + স্টাফ)
export async function staffList(supabase) {
  const { data } = await supabase.from('profiles').select('id, full_name, email, role, staff_active').in('role', ['admin', 'manager', 'assistant']).order('role');
  return (data || []).filter((x) => x.role === 'admin' || x.staff_active !== false);
}
