-- আংশিক পুরনো: সর্বশেষ সংস্করণ cancel_refund_to_wallet.sql-এ
-- অর্ডার ডিলিট (এড রানিং-এর আগ পর্যন্ত)। ২০২৬-১২-১৯ ডাটাবেসে চালু করা হয়েছে (migration delete_order_before_running)।
-- অ্যাডমিন ও স্টাফ পারেন; কাস্টমার নোটিফিকেশন পান না।
create or replace function public.delete_order(p_order text)
returns void language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_role text; v_active boolean; v_status text; v_run timestamptz; v_pay uuid[];
begin
  select role::text, coalesce(staff_active, true) into v_role, v_active from profiles where id = auth.uid();
  if v_role is null or v_role not in ('admin', 'manager', 'assistant') or (v_role <> 'admin' and not v_active) then
    raise exception 'অর্ডার ডিলিটের অনুমতি নেই।';
  end if;
  begin v_id := p_order::uuid; exception when others then raise exception 'অর্ডারটি পাওয়া যায়নি।'; end;
  select status::text, run_start into v_status, v_run from orders where id = v_id for update;
  if not found then raise exception 'অর্ডারটি পাওয়া যায়নি।'; end if;
  -- এড কখনো চালু হয়নি: অপেক্ষমাণ, গৃহীত, বা চালুর আগেই বাতিল (migration delete_order_allow_cancelled_never_run)
  if not (v_status in ('pending', 'accepted') or (v_status = 'cancelled' and v_run is null)) then
    raise exception 'এড রানিং শুরু হওয়ার পর অর্ডার ডিলিট করা যায় না।';
  end if;
  select coalesce(array_agg(distinct pa.payment_id), '{}') into v_pay
  from payment_allocations pa
  where pa.order_id = v_id
    and not exists (select 1 from payment_allocations x where x.payment_id = pa.payment_id and x.order_id <> v_id);
  delete from wallet_tx where order_id = v_id or payment_id = any (v_pay);
  update orders set split_parent = null where split_parent = v_id;
  update orders set split_child = null where split_child = v_id;
  delete from orders where id = v_id;          -- order_events, order_reviews, payment_allocations: cascade; support: set null
  delete from payments where id = any (v_pay); -- sms_transactions.payment_id: set null
  delete from notifications where url like '%' || v_id::text || '%';
end $$;
revoke all on function public.delete_order(text) from public, anon;
grant execute on function public.delete_order(text) to authenticated;
