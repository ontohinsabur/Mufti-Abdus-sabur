-- টাকা তোলার সময় বিশেষ রেটের ছাড় সমন্বয় (২১ ডিসেম্বর ২০২৬ থেকে নতুন জমায়)
-- তোলা যাবে = ব্যালেন্স × (কাস্টমারের রেট ÷ মূল রেট), শুধু "অব্যবহৃত বাজেট" জমায়; পুরনো জমা, অতিরিক্ত পেমেন্ট ও হাতে জমায় কাটা নেই
alter table public.wallet_tx add column if not exists cust_rate numeric, add column if not exists base_rate numeric;
alter table public.wallet_requests add column if not exists wallet_deduct numeric, add column if not exists rate_cut numeric not null default 0;
alter table public.wallet_tx drop constraint if exists wallet_tx_type_check;
alter table public.wallet_tx add constraint wallet_tx_type_check check (type = any (array['order_unused','order_use','refund_out','withdraw','adjust','overpay','rate_cut']));

create or replace function public.trg_wallet_tx_rates() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.type = 'order_unused' and new.amount > 0 and new.order_id is not null and new.cust_rate is null then
    select o.rate_bdt_per_usd, s.rate_bdt_per_usd into new.cust_rate, new.base_rate
      from orders o left join services s on s.id = o.service_id where o.id = new.order_id;
  end if;
  return new;
end $$;
drop trigger if exists wallet_tx_rates on public.wallet_tx;
create trigger wallet_tx_rates before insert on public.wallet_tx for each row execute function public.trg_wallet_tx_rates();

create or replace function public._wallet_pick(a numeric[], f numeric[], hi boolean) returns int language plpgsql immutable as $$
declare i int; best int := null;
begin
  for i in 1 .. coalesce(array_length(a,1),0) loop
    if a[i] > 0.000001 and (best is null or (hi and f[i] > f[best]) or (not hi and f[i] < f[best])) then best := i; end if;
  end loop;
  return best;
end $$;

create or replace function public.wallet_payout_quote(p_customer uuid default null, p_amount numeric default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare c uuid := coalesce(p_customer, auth.uid()); a numeric[] := '{}'; f numeric[] := '{}';
  t record; need numeric; i int; take numeric; bal numeric := 0; val numeric := 0; wd numeric; ded numeric := 0; v numeric;
begin
  if c is null or (c <> auth.uid() and not public.is_admin()) then raise exception 'অনুমতি নেই।'; end if;
  for t in (select type, amount, cust_rate, base_rate, created_at, id, 0 as o from wallet_tx where customer_id = c
            union all select 'withdraw', -coalesce(wallet_deduct, amount), null, null, created_at, id, 1 from wallet_requests where customer_id = c and status = 'pending'
            order by o, created_at, id) loop
    if t.amount > 0 then
      a := a || t.amount;
      f := f || case when t.cust_rate > 0 and t.base_rate > 0 and t.cust_rate < t.base_rate then t.cust_rate / t.base_rate else 1 end;
    else
      need := -t.amount;
      while need > 0.000001 loop
        i := public._wallet_pick(a, f, t.type in ('withdraw','rate_cut'));
        exit when i is null;
        take := least(need, a[i]); a[i] := a[i] - take; need := need - take;
      end loop;
    end if;
  end loop;
  for i in 1 .. coalesce(array_length(a,1),0) loop bal := bal + a[i]; val := val + a[i] * f[i]; end loop;
  wd := greatest(floor(val), 0);
  if p_amount is not null and p_amount > 0 then
    if p_amount >= wd then ded := bal;
    else
      need := p_amount;
      while need > 0.000001 loop
        i := public._wallet_pick(a, f, true);
        exit when i is null;
        v := a[i] * f[i];
        if v >= need then ded := ded + need / f[i]; a[i] := a[i] - need / f[i]; need := 0;
        else ded := ded + a[i]; need := need - v; a[i] := 0; end if;
      end loop;
      ded := least(round(ded, 2), bal);
    end if;
  end if;
  return jsonb_build_object('balance', round(greatest(bal,0),2), 'withdrawable', wd, 'cut_if_all', round(greatest(bal - wd, 0), 2),
                            'deduct', round(ded,2), 'cut', round(greatest(ded - coalesce(p_amount,0), 0), 2));
end $$;
grant execute on function public.wallet_payout_quote(uuid, numeric) to authenticated;

create or replace function public.request_wallet_withdraw(p_amount numeric, p_method text, p_account text, p_note text default null)
returns wallet_requests language plpgsql security definer set search_path to 'public' as $$
declare v_r wallet_requests; q jsonb;
begin
  if p_amount is null or p_amount <= 0 then raise exception 'সঠিক পরিমাণ লিখুন।'; end if;
  p_amount := round(p_amount, 2);
  q := public.wallet_payout_quote(auth.uid(), p_amount);
  if p_amount > (q->>'withdrawable')::numeric then raise exception 'এত টাকা তোলা যাবে না (তোলা যাবে সর্বোচ্চ ৳%)।', q->>'withdrawable'; end if;
  if coalesce(trim(p_account),'') = '' then raise exception 'কোন নম্বরে টাকা নেবেন লিখুন।'; end if;
  insert into wallet_requests(customer_id, amount, method, account, note, wallet_deduct, rate_cut)
    values (auth.uid(), p_amount, p_method, trim(p_account), nullif(trim(p_note),''), (q->>'deduct')::numeric, (q->>'cut')::numeric)
  returning * into v_r;
  return v_r;
end $$;

create or replace function public.process_wallet_request(p_id bigint, p_ok boolean, p_trx text default null, p_note text default null)
returns wallet_requests language plpgsql security definer set search_path to 'public' as $$
declare v_r wallet_requests;
begin
  if not public.is_super() then raise exception 'শুধু অ্যাডমিন।'; end if;
  select * into v_r from wallet_requests where id = p_id and status = 'pending' for update;
  if v_r.id is null then raise exception 'অনুরোধটি পাওয়া যায়নি।'; end if;
  if p_ok then
    if public.wallet_balance(v_r.customer_id) < coalesce(v_r.wallet_deduct, v_r.amount) - 0.005 then raise exception 'গ্রাহকের ওয়ালেটে যথেষ্ট ব্যালেন্স নেই।'; end if;
    insert into wallet_tx(customer_id, type, amount, request_id, note, created_by)
      values (v_r.customer_id, 'withdraw', -v_r.amount, v_r.id, 'ওয়ালেট থেকে টাকা তোলা (' || v_r.method || ' ' || v_r.account || ')', auth.uid());
    if v_r.rate_cut > 0 then
      insert into wallet_tx(customer_id, type, amount, request_id, note, created_by)
        values (v_r.customer_id, 'rate_cut', -v_r.rate_cut, v_r.id, 'টাকা তোলায় বিশেষ রেটের ছাড় সমন্বয় (মূল রেট অনুযায়ী)', auth.uid());
    end if;
  end if;
  update wallet_requests set status = case when p_ok then 'done' else 'rejected' end, trx_id = nullif(trim(p_trx),''),
         admin_note = nullif(trim(p_note),''), processed_by = auth.uid(), processed_at = now()
   where id = p_id returning * into v_r;
  return v_r;
end $$;
