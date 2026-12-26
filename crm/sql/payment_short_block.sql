-- কাস্টমার নির্বাচিত অর্ডারের মোটের চেয়ে কম টাকা পাঠিয়ে পেমেন্ট জমা দিতে পারবেন না (২৬ ডিসেম্বর ২০২৬)
-- p_amount: অ্যাডমিনের জন্য আগের মতো "কত পেয়েছেন"; কাস্টমারের জন্য "কত পাঠিয়েছেন"। পয়সা ধরা হয় না।
CREATE OR REPLACE FUNCTION public.submit_payment(p_orders uuid[], p_method text, p_sender text DEFAULT NULL::text, p_trx text DEFAULT NULL::text, p_note text DEFAULT NULL::text, p_amount numeric DEFAULT NULL::numeric)
 RETURNS payments
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_admin boolean := public.is_admin(); v_cust uuid; v_alloc jsonb := '{}'; r record; v_left numeric; v_rem numeric; v_total numeric;
begin
  if v_admin and not public.has_perm('pay.record') then raise exception 'পেমেন্ট রেকর্ডের অনুমতি নেই।'; end if;
  if coalesce(array_length(p_orders,1),0) = 0 then raise exception 'অন্তত একটি অর্ডার নির্বাচন করুন।'; end if;
  select distinct customer_id into v_cust from orders where id = any(p_orders);
  if (select count(distinct customer_id) from orders where id = any(p_orders)) <> 1 then raise exception 'একই গ্রাহকের অর্ডার নির্বাচন করুন।'; end if;
  if not v_admin and v_cust <> auth.uid() then raise exception 'অনুমতি নেই।'; end if;
  if p_method = 'wallet' then raise exception 'ওয়ালেট থেকে পরিশোধ করতে "ওয়ালেট দিয়ে পরিশোধ" ব্যবহার করুন।'; end if;
  v_left := case when v_admin then p_amount end;
  for r in select id, order_no, status, total_bdt, paid_amount from orders where id = any(p_orders) order by created_at loop
    if r.total_bdt is null then raise exception 'অর্ডার #% এর দাম এখনো ঠিক হয়নি।', r.order_no; end if;
    if r.status = 'cancelled' then raise exception 'অর্ডার #% বাতিল হয়েছে।', r.order_no; end if;
    v_rem := round(r.total_bdt - r.paid_amount - public.order_pending_amount(r.id), 2);
    if v_rem <= 0 then continue; end if;
    if v_left is not null then v_rem := least(v_rem, v_left); v_left := v_left - v_rem; end if;
    if v_rem > 0 then v_alloc := v_alloc || jsonb_build_object(r.id, v_rem); end if;
  end loop;
  if v_alloc = '{}'::jsonb then raise exception 'নির্বাচিত অর্ডারে পরিশোধের কিছু বাকি নেই (অথবা পেমেন্ট যাচাইয়ের অপেক্ষায়)।'; end if;
  if not v_admin then
    select sum(value::numeric) into v_total from jsonb_each_text(v_alloc);
    if coalesce(p_amount, 0) <= 0 then raise exception 'কত টাকা পাঠিয়েছেন সেটা লিখুন।'; end if;
    if trunc(p_amount) < trunc(v_total) then
      raise exception 'নির্বাচিত অর্ডারের মোট ৳%, কিন্তু পাঠিয়েছেন ৳%। কিছু অর্ডারের টিক তুলে আবার জমা দিন।', v_total, p_amount;
    end if;
    -- এই TrxID-এর SMS আগে এসে থাকলে আসল টাকার সাথে মেলানো
    if p_method in ('bkash','nagad','rocket') and exists (
      select 1 from sms_transactions where trx_id = upper(regexp_replace(coalesce(p_trx,''), '[^A-Za-z0-9]', '', 'g'))
        and provider = p_method and txn_type in ('received','cashin') and manual = false and trunc(amount) < trunc(v_total)) then
      raise exception 'এই TrxID-তে যত টাকা এসেছে, তা নির্বাচিত অর্ডারের মোট ৳%-এর চেয়ে কম। কিছু অর্ডারের টিক তুলে আবার জমা দিন।', v_total;
    end if;
  end if;
  return public._make_payment(v_cust, v_alloc, p_method, p_sender, p_trx, case when v_admin then 'verified' else 'submitted' end, p_note);
end $function$;
