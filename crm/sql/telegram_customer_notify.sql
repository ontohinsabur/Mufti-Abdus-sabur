-- কাস্টমারদের Telegram নোটিফিকেশন: প্রত্যেকে শুধু নিজের অর্ডার ও পেমেন্টের খবর পান

create table if not exists public.telegram_links (
  customer_id uuid primary key references public.profiles(id) on delete cascade,
  chat_id bigint not null,
  tg_name text,
  linked_at timestamptz not null default now()
);
create index if not exists telegram_links_chat_idx on public.telegram_links(chat_id);
create table if not exists public.telegram_link_codes (
  code_hash text primary key,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists telegram_link_codes_cust_idx on public.telegram_link_codes(customer_id);
alter table public.telegram_links enable row level security;
alter table public.telegram_link_codes enable row level security;
revoke all on public.telegram_links, public.telegram_link_codes from public, anon, authenticated;

-- যেকোনো চ্যাটে মেসেজ (শুধু ভেতরের ফাংশন ডাকে)
create or replace function public.tg_send_to(p_chat bigint, p_text text, p_btn text default null, p_url text default null)
returns void language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare v_tok text; v_body jsonb;
begin
  select value into v_tok from private_config where key = 'telegram_bot_token';
  if v_tok is null or p_chat is null or coalesce(p_text,'') = '' then return; end if;
  v_body := jsonb_build_object('chat_id', p_chat, 'text', left(p_text, 3500), 'disable_web_page_preview', true);
  if p_btn is not null and p_url is not null then
    v_body := v_body || jsonb_build_object('reply_markup', jsonb_build_object('inline_keyboard', jsonb_build_array(jsonb_build_array(jsonb_build_object('text', p_btn, 'url', p_url)))));
  end if;
  perform net.http_post(url := 'https://api.telegram.org/bot' || v_tok || '/sendMessage', body := v_body,
    headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
exception when others then raise warning 'tg_send_to: %', sqlerrm;
end $$;

-- একটা অর্ডারের খবর তার মালিকের কাছে
create or replace function public.tg_customer_order(p_order uuid, p_title text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare o orders; v_chat bigint; v_site text; m text := 'FM999,999,999,990.##';
begin
  select * into o from orders where id = p_order;
  select chat_id into v_chat from telegram_links where customer_id = o.customer_id;
  if o.id is null or v_chat is null then return; end if;
  select value into v_site from private_config where key = 'site_url';
  perform tg_send_to(v_chat, p_title || E'\n\n' || o.service_name || coalesce(E'\nপেজ: ' || o.page_name, '')
    || coalesce(E'\nবাজেট: $' || rtrim(to_char(o.budget_usd, m), '.') || coalesce(' · ' || o.duration_days || ' দিন', ''), '')
    || E'\nবিল: ' || coalesce('৳' || rtrim(to_char(o.total_bdt, m), '.'), 'দাম ঠিক করা বাকি'),
    'অর্ডার দেখুন', v_site || '/orders/' || o.id);
end $$;

-- CRM-এর নোটিফিকেশন তৈরি হলে (অর্ডার/পেমেন্ট) সেই কাস্টমারের Telegram-এ
create or replace function public.trg_tg_customer_notify()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare v_chat bigint; v_site text; v_id text;
begin
  if new.kind not in ('order_new','order_status','order_price','payment_ok','payment_bad') then return new; end if;
  select l.chat_id into v_chat from telegram_links l join profiles p on p.id = l.customer_id where l.customer_id = new.user_id and p.role = 'customer';
  if v_chat is null then return new; end if;
  if new.kind like 'order%' then
    v_id := substring(new.url from '^/orders/([0-9a-f-]{36})');
    if v_id is not null and exists (select 1 from orders where id = v_id::uuid and customer_id = new.user_id) then
      perform tg_customer_order(v_id::uuid, '🔔 ' || new.title);
    end if;
  else
    select value into v_site from private_config where key = 'site_url';
    perform tg_send_to(v_chat, new.title || case when new.kind = 'payment_ok' then coalesce(E'\n\n' || new.body, '') else E'\n\nবিস্তারিত CRM-এ দেখুন।' end,
      'পেমেন্ট দেখুন', v_site || '/payments');
  end if;
  return new;
exception when others then raise warning 'trg_tg_customer_notify: %', sqlerrm; return new;
end $$;
drop trigger if exists notifications_tg_customer on public.notifications;
create trigger notifications_tg_customer after insert on public.notifications for each row execute function public.trg_tg_customer_notify();

-- কাস্টমার নিজে অর্ডার দিলে (এর জন্য CRM নোটিফিকেশন তৈরি হয় না)
create or replace function public.trg_tg_customer_order()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare o orders;
begin
  if new.from_status is not null or new.to_status is distinct from 'pending' then return new; end if;
  select * into o from orders where id = new.order_id;
  if o.source = 'customer' and o.created_at > now() - interval '10 minutes' then
    perform tg_customer_order(o.id, '🛒 আপনার অর্ডার #' || o.order_no || ' জমা হয়েছে');
  end if;
  return new;
exception when others then raise warning 'trg_tg_customer_order: %', sqlerrm; return new;
end $$;
drop trigger if exists order_events_tg_customer on public.order_events;
create trigger order_events_tg_customer after insert on public.order_events for each row execute function public.trg_tg_customer_order();

-- কাস্টমারের জন্য: লিংক তৈরি (১৫ মিনিট, একবার), অবস্থা, বন্ধ
create or replace function public.tg_link_start()
returns text language plpgsql security definer set search_path to 'public' as $$
declare v_code text; v_bot text;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'customer') then raise exception 'শুধু কাস্টমার অ্যাকাউন্টের জন্য।'; end if;
  select value into v_bot from private_config where key = 'telegram_bot_username';
  if v_bot is null then raise exception 'Telegram বট এখন চালু নেই।'; end if;
  v_code := left(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 48);
  delete from telegram_link_codes where customer_id = auth.uid() or expires_at < now();
  insert into telegram_link_codes values (encode(sha256(convert_to(v_code, 'UTF8')), 'hex'), auth.uid(), now() + interval '15 minutes');
  return 'https://t.me/' || v_bot || '?start=' || v_code;
end $$;

create or replace function public.tg_link_status()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('ready', exists(select 1 from private_config where key = 'telegram_bot_username'),
    'linked', l.customer_id is not null, 'name', l.tg_name)
  from (select auth.uid() id) u left join telegram_links l on l.customer_id = u.id;
$$;

create or replace function public.tg_unlink()
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_chat bigint;
begin
  delete from telegram_link_codes where customer_id = auth.uid();
  delete from telegram_links where customer_id = auth.uid() returning chat_id into v_chat;
  if v_chat is not null then perform tg_send_to(v_chat, 'নোটিফিকেশন বন্ধ করা হয়েছে। আবার চালু করতে CRM-এর প্রোফাইল থেকে যুক্ত করুন।'); end if;
end $$;

-- Telegram থেকে আসা মেসেজ (/api/telegram ডাকে; গোপন কোড না মিললে কিছুই হয় না)
create or replace function public.tg_webhook(p_secret text, p_update jsonb)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_msg jsonb := p_update->'message'; v_chat bigint; v_text text; v_code text; v_cust uuid; v_name text; v_site text; v_n int;
begin
  if coalesce(p_secret,'') = '' or not exists (select 1 from private_config where key = 'telegram_webhook_secret' and value = p_secret) then
    raise exception 'invalid_secret'; end if;
  -- কেউ বট ব্লক করলে সংযোগ মুছে ফেলা
  if p_update ? 'my_chat_member' then
    if p_update#>>'{my_chat_member,new_chat_member,status}' = 'kicked' and p_update#>>'{my_chat_member,chat,type}' = 'private' then
      delete from telegram_links where chat_id = (p_update#>>'{my_chat_member,chat,id}')::bigint;
    end if;
    return;
  end if;
  if v_msg is null or v_msg#>>'{chat,type}' is distinct from 'private' then return; end if;
  v_chat := (v_msg#>>'{chat,id}')::bigint; v_text := trim(coalesce(v_msg->>'text',''));
  select value into v_site from private_config where key = 'site_url';

  if v_text ~ '^/start\s+[0-9a-f]{48}$' then
    v_code := substring(v_text from '[0-9a-f]{48}$');
    delete from telegram_link_codes where code_hash = encode(sha256(convert_to(v_code, 'UTF8')), 'hex') and expires_at > now() returning customer_id into v_cust;
    if v_cust is null then
      perform tg_send_to(v_chat, 'এই লিংকের মেয়াদ শেষ বা আগেই ব্যবহার হয়েছে। CRM-এর প্রোফাইল থেকে আবার "Telegram-এ নোটিফিকেশন নিন" চাপুন।', 'প্রোফাইল খুলুন', v_site || '/profile#telegram');
      return;
    end if;
    insert into telegram_links(customer_id, chat_id, tg_name)
      values (v_cust, v_chat, left(nullif(trim(concat_ws(' ', v_msg#>>'{from,first_name}', v_msg#>>'{from,last_name}')), ''), 100))
      on conflict (customer_id) do update set chat_id = excluded.chat_id, tg_name = excluded.tg_name, linked_at = now();
    select coalesce(nullif(full_name,''), email) into v_name from profiles where id = v_cust;
    perform tg_send_to(v_chat, '✓ আপনার অ্যাকাউন্ট যুক্ত হয়েছে: ' || v_name || E'\n\nএখন থেকে আপনার অর্ডার ও পেমেন্টের খবর এখানে পাবেন। বন্ধ করতে /stop লিখুন।');
  elsif v_text ~* '^/stop' then
    delete from telegram_links where chat_id = v_chat; get diagnostics v_n = row_count;
    perform tg_send_to(v_chat, case when v_n > 0 then 'নোটিফিকেশন বন্ধ করা হয়েছে। আবার চালু করতে CRM-এর প্রোফাইল থেকে যুক্ত করুন।' else 'এখানে কোনো অ্যাকাউন্ট যুক্ত নেই।' end);
  elsif v_text ~* '^/(start|help)' then
    if exists (select 1 from telegram_links where chat_id = v_chat) then
      perform tg_send_to(v_chat, 'আপনার অ্যাকাউন্ট যুক্ত আছে। বন্ধ করতে /stop লিখুন।');
    else
      perform tg_send_to(v_chat, E'আসসালামু আলাইকুম। অর্ডারের খবর পেতে আগে আপনার CRM অ্যাকাউন্ট যুক্ত করুন:\n\n১. CRM-এ লগইন করে প্রোফাইল খুলুন\n২. "Telegram-এ নোটিফিকেশন নিন" চাপুন\n৩. Telegram খুললে Start চাপুন', 'প্রোফাইল খুলুন', v_site || '/profile#telegram');
    end if;
  end if;
end $$;

-- Telegram-কে জানানো কোথায় মেসেজ পাঠাবে
create or replace function public.tg_set_webhook()
returns bigint language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare v_tok text; v_sec text; v_site text;
begin
  select value into v_tok from private_config where key = 'telegram_bot_token';
  select value into v_site from private_config where key = 'site_url';
  insert into private_config(key, value) values ('telegram_webhook_secret', left(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 48)) on conflict (key) do nothing;
  select value into v_sec from private_config where key = 'telegram_webhook_secret';
  if v_tok is null then return null; end if;
  return net.http_post(url := 'https://api.telegram.org/bot' || v_tok || '/setWebhook',
    body := jsonb_build_object('url', v_site || '/api/telegram', 'secret_token', v_sec, 'allowed_updates', jsonb_build_array('message','my_chat_member')),
    headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
end $$;

-- সেটিংসে টোকেন বদলালে সংযোগ নতুন করে বসানো; অন্য বট হলে নাম মুছে যায়, তাই কাস্টমারের বাটন লুকিয়ে থাকে
create or replace function public.trg_tg_token_changed()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op = 'UPDATE' and new.value is not distinct from old.value then return new; end if;
  if tg_op = 'UPDATE' and split_part(new.value, ':', 1) <> split_part(old.value, ':', 1) then delete from private_config where key = 'telegram_bot_username'; end if;
  perform tg_set_webhook();
  return new;
exception when others then raise warning 'trg_tg_token_changed: %', sqlerrm; return new;
end $$;
drop trigger if exists private_config_tg_token on public.private_config;
create trigger private_config_tg_token after insert or update on public.private_config for each row when (new.key = 'telegram_bot_token') execute function public.trg_tg_token_changed();

insert into public.private_config(key, value) values ('telegram_bot_username', 'MAS_CRM_Notification_Bot') on conflict (key) do update set value = excluded.value;

-- অনুমতি: ভেতরের ফাংশন বাইরে থেকে চালানো যাবে না (পুরনো tg_send ও tg_order_text সহ)
revoke all on function public.tg_send_to(bigint,text,text,text), public.tg_customer_order(uuid,text), public.trg_tg_customer_notify(), public.trg_tg_customer_order(),
  public.tg_set_webhook(), public.trg_tg_token_changed(), public.tg_link_start(), public.tg_link_status(), public.tg_unlink(), public.tg_webhook(text,jsonb),
  public.tg_send(text), public.tg_order_text(uuid,text,text), public.trg_tg_order_event(), public.trg_tg_payment() from public, anon, authenticated;
grant execute on function public.tg_link_start(), public.tg_link_status(), public.tg_unlink() to authenticated;
grant execute on function public.tg_webhook(text,jsonb) to anon;
