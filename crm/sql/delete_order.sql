-- অর্ডার ডিলিট (এড রানিং-এর আগ পর্যন্ত) — Supabase SQL Editor-এ একবার চালান
-- অ্যাডমিন ও স্টাফ (ম্যানেজার, সহকারী) পারবেন। কাস্টমার কোনো নোটিফিকেশন পান না।
-- অর্ডারের সাথে যুক্ত সব কিছু মোছে: ইনভয়েস/ইভেন্ট/রিভিউ/পেমেন্ট বণ্টন, শুধু এই অর্ডারের পেমেন্ট,
-- ব্যালেন্সের লেনদেন (তাই ব্যালেন্স থেকে কাটা টাকা ফেরত যায়) ও এই অর্ডারের নোটিফিকেশন।
-- সাপোর্ট চ্যাট, SMS লেনদেন আর অডিট লগ মোছে না, শুধু অর্ডারের সাথে যোগ খুলে দেয়।
-- পুরো কাজ একসাথে হয়: কোথাও আটকালে কিছুই মোছে না।

create or replace function public._mas_purge(p_tbl regclass, p_cond text, p_depth int default 0)
returns void language plpgsql security definer set search_path = public as $$
declare fk record; sub text;
begin
  if p_depth > 6 then raise exception 'ডিলিট: সম্পর্কের স্তর অনেক গভীর (%).', p_tbl; end if;
  for fk in
    select c.conrelid::regclass as child, cl.relname as child_name, a.attname as ccol, af.attname as pcol,
           c.confdeltype as act, a.attnotnull as notnull
    from pg_constraint c
    join pg_class cl on cl.oid = c.conrelid
    join pg_attribute a  on a.attrelid  = c.conrelid  and a.attnum  = c.conkey[1]
    join pg_attribute af on af.attrelid = c.confrelid and af.attnum = c.confkey[1]
    where c.contype = 'f' and c.confrelid = p_tbl and array_length(c.conkey, 1) = 1 and c.conrelid <> p_tbl
  loop
    sub := format('%I in (select %I from %s where %s)', fk.ccol, fk.pcol, p_tbl, p_cond);
    if fk.child_name ~ '^(support_|sms_|audit_|approval_)' then
      if fk.act in ('n', 'd', 'c') and fk.child_name !~ '^(support_|sms_)' then continue; end if;
      if not fk.notnull then execute format('update %s set %I = null where %s', fk.child, fk.ccol, sub); end if;
    elsif fk.act in ('n', 'd') then
      continue; -- ডাটাবেস নিজেই খালি করে দেয়
    else
      perform public._mas_purge(fk.child, sub, p_depth + 1);
    end if;
  end loop;
  execute format('delete from %s where %s', p_tbl, p_cond);
end $$;

revoke all on function public._mas_purge(regclass, text, int) from public, anon, authenticated;

create or replace function public.delete_order(p_order text)
returns void language plpgsql security definer set search_path = public as $$
declare v_role text; v_active boolean; v_status text; v_pay text[];
begin
  select role, coalesce(staff_active, true) into v_role, v_active from profiles where id = auth.uid();
  if v_role is null or v_role not in ('admin', 'manager', 'assistant') or (v_role <> 'admin' and not v_active) then
    raise exception 'অর্ডার ডিলিটের অনুমতি নেই।';
  end if;
  select status into v_status from orders where id::text = p_order for update;
  if not found then raise exception 'অর্ডারটি পাওয়া যায়নি।'; end if;
  if v_status not in ('pending', 'accepted') then
    raise exception 'এড রানিং শুরু হওয়ার পর অর্ডার ডিলিট করা যায় না।';
  end if;

  -- শুধু এই অর্ডারের পেমেন্ট (অন্য অর্ডারেও ভাগ হলে রেখে দেওয়া হয়)
  if to_regclass('public.payment_allocations') is not null then
    select array_agg(distinct pa.payment_id::text) into v_pay
    from payment_allocations pa
    where pa.order_id::text = p_order
      and not exists (select 1 from payment_allocations x where x.payment_id = pa.payment_id and x.order_id::text <> p_order);
  end if;

  perform public._mas_purge('public.orders'::regclass, format('id::text = %L', p_order));
  if v_pay is not null then
    perform public._mas_purge('public.payments'::regclass, format('id::text = any (%L::text[])', v_pay));
  end if;

  delete from notifications where url like '%/orders/' || p_order || '%';
end $$;

revoke all on function public.delete_order(text) from public, anon;
grant execute on function public.delete_order(text) to authenticated;
