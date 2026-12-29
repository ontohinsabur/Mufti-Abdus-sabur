-- ২৯ ডিসেম্বর ২০২৬: লিগ্যাল/হেলথ ভাগ, ট্যাগ এডিট, ফেসবুক পেজের লিংক, পেমেন্ট রেকর্ডে ব্যালেন্স

-- ১. কাজের ধরন -----------------------------------------------------------
alter table public.profiles add column if not exists work_type text not null default 'legal' check (work_type in ('legal','health'));
alter table public.orders   add column if not exists work_type text not null default 'legal' check (work_type in ('legal','health'));

create or replace function public.guard_profile_update() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if auth.uid() is null then return new; end if;
  -- মূল অ্যাডমিনের প্রোফাইল শুধু তিনি নিজে বদলাতে পারেন
  if old.role = 'admin' and old.id <> auth.uid() then raise exception 'অ্যাডমিনের প্রোফাইল বদলানো যাবে না।'; end if;
  if not public.is_super() then
    new.role := old.role; new.staff_active := old.staff_active; new.assigned_staff := old.assigned_staff;
    new.legacy_wp_id := old.legacy_wp_id; new.email := old.email; new.work_type := old.work_type;
  end if;
  if not public.has_perm('customers.approve') then
    new.status := old.status; new.approved_at := old.approved_at; new.approved_by := old.approved_by;
  end if;
  if old.id <> auth.uid() and not public.has_perm('customers.edit') then
    new.full_name := old.full_name; new.phone := old.phone; new.whatsapp := old.whatsapp; new.note := old.note;
  end if;
  if not public.has_perm('customers.edit') then
    new.note := old.note; new.tags := old.tags; new.pay_later_enabled := old.pay_later_enabled; new.pay_later_limit := old.pay_later_limit; new.pay_later_due_days := old.pay_later_due_days;
  end if;
  return new;
end $function$;

-- অর্ডার যে সময়ে হয়েছে, কাস্টমারের তখনকার ধরনই থাকে; ভাগ করা অর্ডার আগেরটার ধরন নেয়
create or replace function public.trg_order_work_type() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  new.work_type := coalesce((select work_type from orders where id = new.split_parent), (select work_type from profiles where id = new.customer_id), 'legal');
  return new;
end $function$;
drop trigger if exists orders_work_type on public.orders;
create trigger orders_work_type before insert on public.orders for each row execute function public.trg_order_work_type();

create or replace function public.set_customer_work_type(p_customer uuid, p_type text) returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.is_super() then raise exception 'কাজের ধরন শুধু অ্যাডমিন বদলাতে পারেন।'; end if;
  if p_type is null or p_type not in ('legal','health') then raise exception 'লিগ্যাল অথবা হেলথ বেছে নিন।'; end if;
  update profiles set work_type = p_type where id = p_customer and role = 'customer' and work_type <> p_type;
  if found then
    -- অন্য আইডি, তাই এক্সেসের প্রশ্ন আবার আসবে
    update facebook_pages set access_confirmed_at = null where customer_id = p_customer and access_confirmed_at is not null;
    insert into audit_log(actor, action, target, details) values (auth.uid(), 'customer_work_type', p_customer::text, jsonb_build_object('work_type', p_type));
  end if;
end $function$;

insert into public.settings(key, value) values ('access_id_health', '{"link":"","business_portfolio_id":""}') on conflict (key) do nothing;

-- ২. ট্যাগ ----------------------------------------------------------------
insert into public.settings(key, value) values ('customer_tags', '["VIP","নিয়মিত","নতুন","বকেয়াপ্রবণ","বড় বাজেট","এজেন্সি"]') on conflict (key) do nothing;

create or replace function public.set_customer_tags(p_customer uuid, p_tags text[]) returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.has_perm('customers.edit') then raise exception 'অনুমতি নেই।'; end if;
  update profiles set tags = (select coalesce(array_agg(distinct left(trim(t), 40)) filter (where trim(t) <> ''), '{}') from unnest(coalesce(p_tags,'{}')) t)
   where id = p_customer and role = 'customer';
end $function$;

-- p_new ফাঁকা = ট্যাগ মুছে ফেলা; নতুন নাম আগে থেকে থাকলে দুটো এক হয়ে যায়
create or replace function public.edit_customer_tag(p_old text, p_new text default null) returns integer language plpgsql security definer set search_path to 'public' as $function$
declare v_new text := nullif(left(trim(coalesce(p_new,'')),40),''); v_n int;
begin
  if not public.has_perm('customers.edit') then raise exception 'অনুমতি নেই।'; end if;
  if coalesce(p_old,'') = '' then raise exception 'ট্যাগ বেছে নিন।'; end if;
  update profiles set tags = (select coalesce(array_agg(distinct x) filter (where x is not null), '{}')
                                from (select case when t = p_old then v_new else t end x from unnest(tags) t) s)
   where role = 'customer' and p_old = any(tags);
  get diagnostics v_n = row_count;
  update settings set value = (select coalesce(jsonb_agg(x order by i), '[]'::jsonb) from (
      select x, min(i) i from (select case when t = p_old then v_new else t end x, i from jsonb_array_elements_text(value) with ordinality e(t,i)) a
       where x is not null group by x) b)
   where key = 'customer_tags';
  return v_n;
end $function$;

-- ৩. ফেসবুক পেজের লিংক ------------------------------------------------------
-- পোস্ট/পেজের পুরো লিংক থেকে পেজের লিংক; বের করা না গেলে null
create or replace function public.fb_page_url(p text) returns text language plpgsql immutable set search_path to 'public' as $function$
declare t text := trim(coalesce(p,'')); m text;
begin
  if t !~* '^https?://([a-z0-9-]+\.)*facebook\.com/' then return null; end if;
  m := (regexp_match(t, '^https?://[^/]+/people/[^/?#]+/([0-9]+)', 'i'))[1];
  if m is null and t ~* '^https?://[^/]+/(profile|story|permalink)\.php' then m := (regexp_match(t, '[?&]id=([0-9]+)', 'i'))[1]; end if;
  if m is null then m := (regexp_match(t, '^https?://[^/]+/([A-Za-z0-9._-]+)/(posts|videos|photos|reels)(/|\?|$)', 'i'))[1]; end if;
  if m is null then m := (regexp_match(t, '^https?://[^/]+/([A-Za-z0-9._-]{3,})/?([?#].*)?$', 'i'))[1]; end if;
  if m is null or m ~* '\.php$' or lower(m) in ('share','reel','reels','watch','groups','login','people','story','events','marketplace','hashtag','plugins','photo','video','videos','photos','posts','help') then return null; end if;
  return 'https://www.facebook.com/' || m;
end $function$;

-- হাতে লেখা পেজের লিংক: শুধু ফেসবুক/ইনস্টাগ্রাম চলবে
create or replace function public.fb_clean_link(p text) returns text language plpgsql immutable set search_path to 'public' as $function$
declare t text := trim(coalesce(p,''));
begin
  if t = '' then return null; end if;
  if t !~* '^https?://' then t := 'https://' || t; end if;
  if t ~ '\s' or t !~* '^https?://([a-z0-9-]+\.)*(facebook\.com|fb\.com|fb\.me|fb\.watch|instagram\.com)/' then return null; end if;
  return coalesce(public.fb_page_url(t), t);
end $function$;

alter table public.orders add column if not exists page_url text;

create or replace function public.trg_fbp_clean_url() returns trigger language plpgsql set search_path to 'public' as $function$
begin new.url := public.fb_clean_link(new.url); return new; end $function$;
drop trigger if exists fbp_clean_url on public.facebook_pages;
create trigger fbp_clean_url before insert or update of url on public.facebook_pages for each row execute function public.trg_fbp_clean_url();

create or replace function public.trg_order_page_url() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare v text;
begin
  v := coalesce((select public.fb_page_url(canonical) from link_previews where url = split_part(new.post_url,'#',1)),
                public.fb_page_url(new.post_url),
                (select url from facebook_pages where id = new.page_id));
  if v is null and tg_op = 'UPDATE' and new.post_url is not distinct from old.post_url and new.page_id is not distinct from old.page_id then v := old.page_url; end if;
  new.page_url := v;
  return new;
end $function$;
drop trigger if exists orders_page_url on public.orders;
create trigger orders_page_url before insert or update of post_url, page_id on public.orders for each row execute function public.trg_order_page_url();

-- সেভ করা পেজে লিংক না থাকলে অর্ডার থেকে বসে (একই নামে আলাদা আলাদা পেজ থাকলে বসে না)
create or replace function public.trg_order_page_fill() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.page_id is not null and new.page_url is not null then
    update facebook_pages f set url = new.page_url where f.id = new.page_id and f.url is null
      and not exists (select 1 from orders o where o.page_id = f.id and o.page_url is distinct from new.page_url and o.page_url is not null);
  end if;
  return null;
end $function$;
drop trigger if exists orders_page_fill on public.orders;
create trigger orders_page_fill after insert or update of post_url, page_id, page_url on public.orders for each row execute function public.trg_order_page_fill();

create or replace function public.trg_fbp_url_orders() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.url is distinct from old.url then
    update orders set page_url = new.url where page_id = new.id and (page_url is null or page_url = old.url) and page_url is distinct from new.url;
  end if;
  return null;
end $function$;
drop trigger if exists fbp_url_orders on public.facebook_pages;
create trigger fbp_url_orders after update of url on public.facebook_pages for each row execute function public.trg_fbp_url_orders();

-- পোস্টের তথ্য পরে এলে (link-preview) অর্ডারে পেজের লিংক বসে
create or replace function public.trg_preview_page_url() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare v text := public.fb_page_url(new.canonical);
begin
  if v is not null then update orders set page_url = v where split_part(post_url,'#',1) = new.url and page_url is distinct from v; end if;
  return null;
end $function$;
drop trigger if exists lp_page_url on public.link_previews;
create trigger lp_page_url after insert or update of canonical on public.link_previews for each row execute function public.trg_preview_page_url();

-- পুরনো অর্ডার ও পেজে লিংক বসানো (updated_at না বদলে)
alter table public.orders disable trigger orders_touch;
alter table public.orders disable trigger orders_page_fill;
update public.orders o set page_url = x.v from (
  select o2.id, coalesce(public.fb_page_url(l.canonical), public.fb_page_url(o2.post_url)) v from public.orders o2 left join public.link_previews l on l.url = split_part(o2.post_url,'#',1)) x
 where x.id = o.id and x.v is not null;
update public.facebook_pages f set url = x.u from (
  select page_id, min(page_url) u from public.orders where page_id is not null and page_url is not null group by page_id having count(distinct page_url) = 1) x
 where x.page_id = f.id and f.url is null;
update public.orders o set page_url = f.url from public.facebook_pages f where f.id = o.page_id and o.page_url is null and f.url is not null;
alter table public.orders enable trigger orders_page_fill;
alter table public.orders enable trigger orders_touch;

-- ৪. পেমেন্ট রেকর্ডে কাস্টমারের ব্যালেন্স -------------------------------------
-- p_wallet: ব্যালেন্স থেকে যত কাটবে (পুরনো অর্ডার আগে)। p_wallet_only না হলে বাকি টাকা p_method-এ রেকর্ড হয়। সব একসাথে, নয়তো কিছুই না।
create or replace function public.record_payment_with_wallet(p_orders uuid[], p_wallet numeric, p_wallet_only boolean default false, p_method text default null,
  p_sender text default null, p_trx text default null, p_note text default null, p_amount numeric default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $function$
declare v_cust uuid; v_bal numeric; v_left numeric := round(coalesce(p_wallet,0),2); v_used numeric := 0; v_rem numeric; v_amt numeric; v_open numeric := 0; r record; v_pay payments; v_main payments;
begin
  if not public.has_perm('pay.record') then raise exception 'পেমেন্ট রেকর্ডের অনুমতি নেই।'; end if;
  if coalesce(array_length(p_orders,1),0) = 0 then raise exception 'অন্তত একটি অর্ডার নির্বাচন করুন।'; end if;
  if v_left <= 0 then raise exception 'ব্যালেন্স থেকে কত টাকা কাটবেন লিখুন।'; end if;
  if (select count(distinct customer_id) from orders where id = any(p_orders)) <> 1 then raise exception 'একই গ্রাহকের অর্ডার নির্বাচন করুন।'; end if;
  select customer_id into v_cust from orders where id = any(p_orders) limit 1;
  perform 1 from profiles where id = v_cust for update;  -- একই ব্যালেন্স দুইবার খরচ ঠেকাতে
  perform 1 from orders where id = any(p_orders) order by id for update;
  v_bal := public.wallet_balance(v_cust);
  if v_left > v_bal then raise exception 'কাস্টমারের ব্যালেন্স আছে ৳%, এর বেশি কাটা যাবে না।', greatest(v_bal,0); end if;
  for r in select id, order_no, status, total_bdt, paid_amount from orders where id = any(p_orders) order by created_at loop
    if r.total_bdt is null then raise exception 'অর্ডার #% এর দাম এখনো ঠিক হয়নি।', r.order_no; end if;
    if r.status = 'cancelled' then raise exception 'অর্ডার #% বাতিল হয়েছে।', r.order_no; end if;
    v_rem := round(r.total_bdt - r.paid_amount - public.order_pending_amount(r.id), 2);
    if v_rem <= 0 then continue; end if;
    v_amt := least(v_rem, v_left);
    if v_amt > 0 then
      v_pay := public._make_payment(v_cust, jsonb_build_object(r.id, v_amt), 'wallet', null, null, 'verified', p_note, 'ওয়ালেট ব্যালেন্স থেকে');
      insert into wallet_tx(customer_id, type, amount, order_id, payment_id, note, created_by)
        values (v_cust, 'order_use', -v_amt, r.id, v_pay.id, 'অর্ডার #' || r.order_no || ' এর দাম থেকে কাটা হয়েছে', auth.uid());
      v_left := v_left - v_amt; v_used := v_used + v_amt;
    end if;
    v_open := v_open + v_rem - v_amt;
  end loop;
  if v_used <= 0 then raise exception 'নির্বাচিত অর্ডারে পরিশোধের কিছু বাকি নেই।'; end if;
  if not coalesce(p_wallet_only,false) and v_open > 0 then
    v_main := public.submit_payment(p_orders, p_method, p_sender, p_trx, p_note, p_amount);
  end if;
  return jsonb_build_object('wallet', v_used, 'amount', coalesce(v_main.amount,0), 'payment_no', v_main.payment_no, 'left', round(v_open - coalesce(v_main.amount,0),2));
end $function$;

revoke all on function public.set_customer_work_type(uuid,text), public.edit_customer_tag(text,text), public.record_payment_with_wallet(uuid[],numeric,boolean,text,text,text,text,numeric) from public, anon;
grant execute on function public.set_customer_work_type(uuid,text), public.edit_customer_tag(text,text), public.record_payment_with_wallet(uuid[],numeric,boolean,text,text,text,text,numeric) to authenticated;
revoke all on function public.trg_order_work_type(), public.trg_order_page_url(), public.trg_order_page_fill(), public.trg_fbp_url_orders(), public.trg_preview_page_url(), public.trg_fbp_clean_url() from public, anon, authenticated;
