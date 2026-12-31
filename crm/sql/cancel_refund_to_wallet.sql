-- পরিশোধিত অর্ডার বাতিল করলে টাকা কাস্টমারের ব্যালেন্সে ফেরত (wallet_tx.type = 'order_cancel')
alter table public.wallet_tx drop constraint wallet_tx_type_check;
alter table public.wallet_tx add constraint wallet_tx_type_check check (type = any (array['order_unused','order_use','refund_out','withdraw','adjust','overpay','rate_cut','order_cancel']));

-- বিশেষ রেটের নিয়ম অব্যবহৃত বাজেটের মতোই
create or replace function public.trg_wallet_tx_rates() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.type in ('order_unused','order_cancel') and new.amount > 0 and new.order_id is not null and new.cust_rate is null then
    select o.rate_bdt_per_usd, s.rate_bdt_per_usd into new.cust_rate, new.base_rate
      from orders o left join services s on s.id = o.service_id where o.id = new.order_id;
  end if;
  return new;
end $function$;

-- বাতিল অর্ডারে বসা যাচাই হওয়া টাকা ব্যালেন্সে সরানো; কত টাকা সরল তা ফেরত দেয়
create or replace function public._refund_cancelled_order(p_order uuid) returns numeric language plpgsql security definer set search_path to 'public' as $function$
declare o orders; a record; v_sum numeric := 0;
begin
  select * into o from orders where id = p_order for update;
  if o.id is null or o.status <> 'cancelled' then return 0; end if;
  for a in select pa.payment_id, pa.amount, p.payment_no, p.method from payment_allocations pa join payments p on p.id = pa.payment_id
            where pa.order_id = p_order and p.status = 'verified' order by p.created_at loop
    delete from payment_allocations where payment_id = a.payment_id and order_id = p_order;
    insert into wallet_tx(customer_id, type, amount, order_id, payment_id, note, created_by)
      values (o.customer_id, 'order_cancel', a.amount, p_order, a.payment_id,
              'অর্ডার #' || o.order_no || coalesce(' (' || o.page_name || ')', '') || ' বাতিল: ' ||
              case a.method when 'bkash' then 'বিকাশ' when 'nagad' then 'নগদ' when 'rocket' then 'রকেট' when 'bank' then 'ব্যাংক' when 'cash' then 'ক্যাশ' else 'ব্যালেন্স' end ||
              ' পেমেন্ট #' || a.payment_no || ' এর টাকা ব্যালেন্সে ফেরত', auth.uid());
    v_sum := v_sum + a.amount;
  end loop;
  if v_sum > 0 then
    update orders set paid_amount = 0, payment_status = public.calc_payment_status(total_bdt, 0) where id = p_order;
  end if;
  return v_sum;
end $function$;
revoke execute on function public._refund_cancelled_order(uuid) from public, anon, authenticated;

-- বাতিলের পরে কোনো পেমেন্ট যাচাই হলে সেটাও ব্যালেন্সে যায়
create or replace function public.recalc_order_paid(p_order uuid) returns void language plpgsql security definer set search_path to 'public' as $function$
declare v_paid numeric; v_status order_status; v_no bigint; v_cust uuid; v_back numeric;
begin
  select status, order_no, customer_id into v_status, v_no, v_cust from orders where id = p_order for update;
  if v_status = 'cancelled' then
    v_back := public._refund_cancelled_order(p_order);
    if v_back > 0 then
      insert into order_events(order_id, actor, note) values (p_order, auth.uid(), 'বাতিল অর্ডারের পেমেন্ট যাচাই হয়েছে; ৳' || v_back || ' ব্যালেন্সে জমা');
      perform public.notify_user(v_cust, 'wallet', '৳' || v_back || ' ব্যালেন্সে জমা হয়েছে', 'অর্ডার #' || v_no || ' বাতিল হওয়ায় টাকাটা আপনার ব্যালেন্সে রাখা হয়েছে।', '/wallet');
    end if;
  end if;
  select coalesce(sum(a.amount),0) into v_paid from payment_allocations a join payments p on p.id = a.payment_id
   where a.order_id = p_order and p.status = 'verified';
  update orders set paid_amount = v_paid, payment_status = public.calc_payment_status(total_bdt, v_paid) where id = p_order;
end $function$;

create or replace function public.set_order_status(p_order uuid, p_status order_status, p_note text default null) returns orders language plpgsql security definer set search_path to 'public' as $function$
declare v_o public.orders; v_old public.order_status; v_back numeric := 0; v_wait numeric := 0; v_note text := nullif(trim(p_note),'');
begin
  if not public.has_perm('orders.status') then raise exception 'শুধু অ্যাডমিন স্ট্যাটাস বদলাতে পারেন।'; end if;
  if p_status = 'cancelled' and not public.is_super() then raise exception 'অর্ডার বাতিল করতে অ্যাডমিনের অনুমোদন লাগবে।'; end if;
  select * into v_o from orders where id = p_order for update;
  if v_o.id is null then raise exception 'অর্ডার পাওয়া যায়নি।'; end if;
  v_old := v_o.status;
  if v_old = p_status then return v_o; end if;
  -- কাজ শেষ হওয়া পরিশোধিত অর্ডার বাতিল নয়: খরচ না হওয়া অংশ "অব্যবহৃত বাজেট" দিয়ে ফেরত যায়
  if p_status = 'cancelled' and v_old = 'completed' and (coalesce(v_o.paid_amount,0) > 0 or public.order_pending_amount(v_o.id) > 0) then
    raise exception 'সম্পন্ন হওয়া পরিশোধিত অর্ডার বাতিল করা যায় না। খরচ না হওয়া টাকা "অব্যবহৃত বাজেট / ফেরত" থেকে ব্যালেন্সে দিন।';
  end if;
  if v_old in ('completed','cancelled') and p_status not in ('pending','accepted') then
    raise exception 'সম্পন্ন/বাতিল অর্ডার আবার চালু করতে চাইলে আগে গৃহীত করুন।'; end if;

  if p_status = 'running' then
    if v_o.quote_status = 'pending' then raise exception 'আগে এই অর্ডারের দাম (কোটেশন) ঠিক করুন।'; end if;
    if v_o.paused_at is not null and v_o.run_end is not null then         -- resume from off: time did not advance
      v_o.run_end := v_o.run_end + (now() - v_o.paused_at); v_o.paused_at := null;
    elsif v_o.run_start is null then
      v_o.run_start := now();
      v_o.run_end := case when v_o.duration_days is not null then now() + make_interval(days => v_o.duration_days) end;
    end if;
  elsif p_status = 'off' then
    if v_old <> 'running' then raise exception 'শুধু চলমান এড অফ করা যায়।'; end if;
    v_o.paused_at := now();
  elsif p_status = 'completed' then
    v_o.completed_at := now();
    if v_o.paused_at is not null then v_o.paused_at := null; end if;
  end if;

  update orders set status = p_status, run_start = v_o.run_start, run_end = v_o.run_end, paused_at = v_o.paused_at,
                    completed_at = case when p_status = 'completed' then v_o.completed_at else completed_at end
   where id = p_order;
  if p_status = 'cancelled' then
    v_wait := public.order_pending_amount(p_order);
    v_back := public._refund_cancelled_order(p_order);
    if v_back > 0 then v_note := concat_ws(E'\n', v_note, '৳' || v_back || ' ব্যালেন্সে জমা হয়েছে'); end if;
    if v_wait > 0 then v_note := concat_ws(E'\n', v_note, 'যাচাই চলা ৳' || v_wait || ' যাচাই হলে ব্যালেন্সে জমা হবে'); end if;
  end if;
  select * into v_o from orders where id = p_order;
  insert into order_events(order_id, from_status, to_status, actor, note) values (p_order, v_old, p_status, auth.uid(), v_note);
  return v_o;
end $function$;

-- স্টাফের বাতিলের অনুরোধ: পরিশোধিত অর্ডারেও চলে (সম্পন্ন হলে নয়)
create or replace function public.request_approval(p_kind text, p_target text, p_payload jsonb, p_note text) returns bigint language plpgsql security definer set search_path to 'public' as $function$
declare v_id bigint; v_name text; v_title text;
begin
  if not public.is_admin() then raise exception 'অনুমতি নেই।'; end if;
  if p_kind not in ('cancel_order','refund_unused','wallet_payout') then raise exception 'অজানা অনুরোধ।'; end if;
  if exists (select 1 from approval_requests where kind = p_kind and target = p_target and status = 'pending') then raise exception 'এই কাজের অনুরোধ আগেই পাঠানো হয়েছে।'; end if;
  if p_kind = 'cancel_order' and exists (select 1 from orders where id = p_target::uuid and status = 'completed' and (paid_amount > 0 or public.order_pending_amount(id) > 0)) then
    raise exception 'সম্পন্ন হওয়া পরিশোধিত অর্ডার বাতিল করা যায় না।';
  end if;
  insert into approval_requests(kind, target, payload, note, requested_by) values (p_kind, p_target, coalesce(p_payload,'{}'), nullif(trim(coalesce(p_note,'')),''), auth.uid()) returning id into v_id;
  select coalesce(nullif(full_name,''), email) into v_name from profiles where id = auth.uid();
  v_title := case p_kind when 'cancel_order' then 'অর্ডার বাতিল' when 'refund_unused' then 'অব্যবহৃত বাজেট নগদ ফেরত' else 'ব্যালেন্স থেকে টাকা পাঠানো' end;
  insert into notifications(user_id, kind, title, body, url)
  select id, 'approval', '🛡 অনুমোদন দরকার: ' || v_title, v_name || coalesce(' — ' || nullif(trim(coalesce(p_note,'')),''), ''), '/admin/team?tab=approvals' from profiles where role = 'admin';
  return v_id;
end $function$;

-- বাতিলের টাকা ব্যালেন্সে গেলে ওই হিসাব ডিলিট করা যায় না (নইলে কাস্টমারের টাকা হারিয়ে যেত)
create or replace function public.delete_order(p_order text) returns void language plpgsql security definer set search_path to 'public' as $function$
declare v_id uuid; v_role text; v_active boolean; v_status text; v_run timestamptz; v_pay uuid[];
begin
  select role::text, coalesce(staff_active, true) into v_role, v_active from profiles where id = auth.uid();
  if v_role is null or v_role not in ('admin', 'manager', 'assistant') or (v_role <> 'admin' and not v_active) then
    raise exception 'অর্ডার ডিলিটের অনুমতি নেই।';
  end if;
  begin v_id := p_order::uuid; exception when others then raise exception 'অর্ডারটি পাওয়া যায়নি।'; end;
  select status::text, run_start into v_status, v_run from orders where id = v_id for update;
  if not found then raise exception 'অর্ডারটি পাওয়া যায়নি।'; end if;
  -- এড কখনো চালু হয়নি এমন অর্ডার: অপেক্ষমাণ, গৃহীত, বা চালুর আগেই বাতিল
  if not (v_status in ('pending', 'accepted') or (v_status = 'cancelled' and v_run is null)) then
    raise exception 'এড রানিং শুরু হওয়ার পর অর্ডার ডিলিট করা যায় না।';
  end if;
  select coalesce(array_agg(distinct pa.payment_id), '{}') into v_pay
  from payment_allocations pa
  where pa.order_id = v_id
    and not exists (select 1 from payment_allocations x where x.payment_id = pa.payment_id and x.order_id <> v_id);
  if exists (select 1 from wallet_tx where type = 'order_cancel' and (order_id = v_id or payment_id = any (v_pay))) then
    raise exception 'বাতিলের টাকা কাস্টমারের ব্যালেন্সে জমা হয়েছে, তাই হিসাব রাখতে এটি ডিলিট করা যাবে না। দরকার হলে অর্ডারটি বাতিল করে রাখুন।';
  end if;
  delete from wallet_tx where order_id = v_id or payment_id = any (v_pay);
  update orders set split_parent = null where split_parent = v_id;
  update orders set split_child = null where split_child = v_id;
  delete from orders where id = v_id;
  delete from payments where id = any (v_pay);
  delete from notifications where url like '%' || v_id::text || '%';
end $function$;
