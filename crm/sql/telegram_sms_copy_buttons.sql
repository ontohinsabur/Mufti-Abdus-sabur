-- টাকা আসার SMS Telegram বটে পাঠানো + নম্বর/টাকা/TrxID কপি বাটন

-- টেক্সট + inline keyboard পাঠায়; ব্যর্থ হলে মূল কাজ (অর্ডার/পেমেন্ট/SMS) আটকায় না
create or replace function public.tg_send_kb(p_text text, p_kb jsonb default null, p_html boolean default false)
returns void language plpgsql security definer set search_path to 'public', 'extensions' as $f$
declare v_tok text; v_chat text; v_body jsonb;
begin
  select value into v_tok from private_config where key = 'telegram_bot_token';
  select value into v_chat from private_config where key = 'telegram_chat_id';
  if v_tok is null or v_chat is null or coalesce(p_text,'') = '' then return; end if;
  v_body := jsonb_build_object('chat_id', v_chat, 'text', p_text, 'disable_web_page_preview', true);
  if p_html then v_body := v_body || '{"parse_mode":"HTML"}'::jsonb; end if;
  if jsonb_typeof(p_kb) = 'array' and jsonb_array_length(p_kb) > 0 then
    v_body := v_body || jsonb_build_object('reply_markup', jsonb_build_object('inline_keyboard', p_kb));
  end if;
  perform net.http_post(url := 'https://api.telegram.org/bot' || v_tok || '/sendMessage', body := v_body,
    headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
exception when others then raise warning 'tg_send_kb: %', sqlerrm;
end $f$;

-- কপি বাটন: প্রতিটি এক সারিতে; তথ্য না থাকলে সেই বাটন বাদ
create or replace function public.tg_copy_kb(p_number text, p_amount numeric, p_trx text)
returns jsonb language sql immutable set search_path to 'public' as $f$
  select coalesce(jsonb_agg(jsonb_build_array(jsonb_build_object('text', '📋 ' || label || ': ' || val, 'copy_text', jsonb_build_object('text', val))) order by n), '[]'::jsonb)
  from (values
    (1, 'নম্বর', left(regexp_replace(trim(coalesce(p_number,'')), '^\+?88(?=01)', ''), 60)),
    (2, 'টাকা', case when p_amount = trunc(p_amount) then trunc(p_amount)::text else round(p_amount, 2)::text end),
    (3, 'TrxID', left(trim(coalesce(p_trx,'')), 60))
  ) v(n, label, val) where coalesce(val,'') <> '';
$f$;

-- অর্ডারের সাথে দেওয়া (ওয়ালেট বাদে) শেষ পেমেন্টের কপি বাটন
create or replace function public.tg_order_kb(p_order uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare p payments;
begin
  select x.* into p from payments x join payment_allocations a on a.payment_id = x.id
   where a.order_id = p_order and x.method <> 'wallet' order by x.created_at desc limit 1;
  if p.id is null then return null; end if;
  return tg_copy_kb(p.sender, p.amount, p.trx_id);
exception when others then return null;
end $f$;

-- SMS থেকে মেসেজ
create or replace function public.tg_sms_notify(p_id uuid)
returns void language plpgsql security definer set search_path to 'public' as $f$
declare s sms_transactions; v_no text; v_num text; v_txt text; v_amt text;
begin
  select * into s from sms_transactions where id = p_id;
  if s.id is null then return; end if;
  if s.payment_id is not null then select payment_no::text into v_no from payments where id = s.payment_id; end if;
  v_num := regexp_replace(trim(coalesce(s.counterparty,'')), '^\+?88(?=01)', '');
  v_amt := case when s.amount = trunc(s.amount) then to_char(s.amount, 'FM999,999,999,990') else to_char(s.amount, 'FM999,999,999,990.00') end;
  v_txt := '💰 <b>টাকা এসেছে: ৳' || v_amt || '</b>' || E'\n\n'
    || 'মাধ্যম: ' || case s.provider when 'bkash' then 'বিকাশ' when 'nagad' then 'নগদ' when 'rocket' then 'রকেট' when 'upay' then 'উপায়' when 'tallypay' then 'টালি পে' else 'অন্যান্য' end
    || case when s.txn_type = 'cashin' then ' (ক্যাশ ইন)' else '' end || E'\n'
    || case when v_num <> '' then 'প্রেরক: <code>' || replace(replace(replace(v_num,'&','&amp;'),'<','&lt;'),'>','&gt;') || '</code>' || E'\n' else '' end
    || 'TrxID: <code>' || s.trx_id || '</code>' || E'\n'
    || 'সময়: ' || translate(to_char(s.sms_at at time zone 'Asia/Dhaka', 'DD/MM/YYYY, HH12:MI AM'), '0123456789', '০১২৩৪৫৬৭৮৯') || E'\n'
    || 'CRM: ' || case when v_no is not null then '✓ পেমেন্ট #' || v_no || '-এর সাথে মিলেছে' else 'এখনো কোনো পেমেন্টের সাথে মেলেনি' end;
  perform tg_send_kb(v_txt, tg_copy_kb(v_num, s.amount, s.trx_id), true);
end $f$;

create or replace function public.trg_tg_sms()
returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  perform tg_sms_notify(new.id);
  return null;
exception when others then raise warning 'trg_tg_sms: %', sqlerrm; return null;
end $f$;

revoke all on function public.tg_send_kb(text, jsonb, boolean), public.tg_copy_kb(text, numeric, text), public.tg_order_kb(uuid), public.tg_sms_notify(uuid), public.trg_tg_sms() from public, anon, authenticated;

-- deferred: পেমেন্ট মেলানো শেষ হওয়ার পর চলে। ২ দিনের বেশি পুরনো SMS (নতুন ফোন যুক্ত করলে আসে) পাঠানো হয় না
drop trigger if exists sms_transactions_tg on public.sms_transactions;
create constraint trigger sms_transactions_tg after insert on public.sms_transactions
  deferrable initially deferred for each row
  when (new.txn_type in ('received','cashin') and not new.manual and new.sms_at > now() - interval '2 days')
  execute function public.trg_tg_sms();

-- আগের পেমেন্ট ও নতুন অর্ডারের মেসেজে শুধু কপি বাটন যোগ (লেখা অপরিবর্তিত)
do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('public.trg_tg_payment()'::regprocedure);
  n := replace(replace(d, 'perform tg_send(', 'perform tg_send_kb('), $$'DD Mon YYYY, HH12:MI AM'));$$, $$'DD Mon YYYY, HH12:MI AM'), tg_copy_kb(new.sender, new.amount, new.trx_id));$$);
  if n not like '%tg_send_kb(%tg_copy_kb(new.sender%' then raise exception 'trg_tg_payment বদলানো যায়নি'; end if;
  execute n;
  select pg_get_functiondef(oid) into strict d from pg_proc where proname = 'place_order' and pronamespace = 'public'::regnamespace;
  n := replace(d, $$perform public.tg_send(public.tg_order_text(v_o.id, 'NEW ORDER'));$$, $$perform public.tg_send_kb(public.tg_order_text(v_o.id, 'NEW ORDER'), public.tg_order_kb(v_o.id));$$);
  if n = d then raise exception 'place_order বদলানো যায়নি'; end if;
  execute n;
end $do$;
