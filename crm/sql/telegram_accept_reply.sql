-- Telegram বট থেকে অর্ডার গ্রহণ ও কাস্টমারের মেসেজের উত্তর
-- অ্যাডমিন = private_config.telegram_chat_id-র ব্যক্তিগত চ্যাট; কাজ হয় প্রথম অ্যাডমিন অ্যাকাউন্টের নামে

-- Telegram একই খবর আবার পাঠালে যেন কাজ দুবার না হয়
create table if not exists public.telegram_updates (update_id bigint primary key, at timestamptz not null default now());
alter table public.telegram_updates enable row level security;
revoke all on public.telegram_updates from public, anon, authenticated;

-- বটের যেকোনো API ডাকা (শুধু ভেতরের ফাংশন)
create or replace function public.tg_api(p_method text, p_body jsonb)
returns void language plpgsql security definer set search_path to 'public', 'extensions' as $f$
declare v_tok text;
begin
  select value into v_tok from private_config where key = 'telegram_bot_token';
  if v_tok is null then return; end if;
  perform net.http_post(url := 'https://api.telegram.org/bot' || v_tok || '/' || p_method, body := p_body,
    headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
exception when others then raise warning 'tg_api: %', sqlerrm;
end $f$;

-- নতুন অর্ডারের মেসেজের বোতাম: অপেক্ষমাণ হলে "গ্রহণ করুন", তারপর পেমেন্টের কপি বোতাম
create or replace function public.tg_order_kb(p_order uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare p payments; v_st order_status; v_kb jsonb := '[]'::jsonb;
begin
  select status into v_st from orders where id = p_order;
  if v_st = 'pending' then
    v_kb := jsonb_build_array(jsonb_build_array(jsonb_build_object('text', '✅ অর্ডার গ্রহণ করুন', 'callback_data', 'oa:' || p_order)));
  end if;
  select x.* into p from payments x join payment_allocations a on a.payment_id = x.id
   where a.order_id = p_order and x.method <> 'wallet' order by x.created_at desc limit 1;
  if p.id is not null then v_kb := v_kb || coalesce(tg_copy_kb(p.sender, p.amount, p.trx_id), '[]'::jsonb); end if;
  return v_kb;
exception when others then return null;
end $f$;

-- সাপোর্ট মেসেজ অ্যাডমিনের বটে: পুরো লেখা + "উত্তর দিন"। শেষ লাইনের লিংক দেখেই বোঝা যায় উত্তরটা কোন আলোচনার
create or replace function public.tg_support_notify(p_title text, p_body text, p_url text)
returns void language plpgsql security definer set search_path to 'public' as $f$
declare v_id bigint := substring(p_url from '^/admin/support/(\d+)$')::bigint; v_txt text; v_site text;
begin
  select value into v_site from private_config where key = 'site_url';
  select coalesce('অর্ডার #' || o.order_no || ' · ', '') || left(m.body, 3000) into v_txt
    from support_messages m left join orders o on o.id = m.order_id where m.ticket_id = v_id order by m.id desc limit 1;
  perform tg_send_kb(p_title || E'\n\n' || coalesce(v_txt, p_body, '') || E'\n\n' || v_site || p_url,
    case when v_id is not null then jsonb_build_array(jsonb_build_array(jsonb_build_object('text', '↩️ উত্তর দিন', 'callback_data', 'sr:' || v_id))) end);
exception when others then raise warning 'tg_support_notify: %', sqlerrm;
end $f$;

-- অ্যাডমিনের চ্যাট থেকে আসা বোতাম-চাপ ও লেখা
create or replace function public.tg_admin_update(p_update jsonb, p_chat bigint)
returns void language plpgsql security definer set search_path to 'public' as $f$
declare v_cb jsonb := p_update->'callback_query'; v_msg jsonb := p_update->'message'; v_data text; v_admin uuid; v_site text; v_bot text;
  o orders; v_ans text; v_alert boolean := false; v_id bigint; v_name text; v_text text; v_reply jsonb;
begin
  select id into v_admin from profiles where role = 'admin' order by created_at limit 1;
  if v_admin is null then return; end if;
  select value into v_site from private_config where key = 'site_url';
  select split_part(value, ':', 1) into v_bot from private_config where key = 'telegram_bot_token';
  -- CRM-এর নিজের ফাংশনগুলো অনুমতি দেখে auth.uid() দিয়ে; শুধু এই একটা কাজের জন্য
  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  if v_cb is not null then
    v_data := coalesce(v_cb->>'data', '');
    if v_data ~ '^oa:[0-9a-f-]{36}$' then
      select * into o from orders where id = substr(v_data, 4)::uuid;
      if o.id is null then v_ans := 'অর্ডারটি আর নেই।'; v_alert := true;
      elsif o.status <> 'pending' then
        v_ans := 'অর্ডার #' || o.order_no || ' এখন আর অপেক্ষমাণ নেই (' || case o.status when 'accepted' then 'আগেই গৃহীত' when 'running' then 'এড রানিং' when 'off' then 'অফ' when 'completed' then 'সম্পন্ন' else 'বাতিল' end || ')।';
        v_alert := true;
      else
        begin
          perform set_order_status(o.id, 'accepted', null);
          v_ans := '✓ অর্ডার #' || o.order_no || ' গ্রহণ করা হয়েছে';
        exception when others then v_ans := left(sqlerrm, 190); v_alert := true;
        end;
      end if;
      select * into o from orders where id = o.id;
      if o.id is not null and o.status <> 'pending' and v_cb#>>'{message,message_id}' is not null then
        perform tg_api('editMessageReplyMarkup', jsonb_build_object('chat_id', p_chat, 'message_id', (v_cb#>>'{message,message_id}')::bigint,
          'reply_markup', jsonb_build_object('inline_keyboard', jsonb_build_array(jsonb_build_array(jsonb_build_object(
            'text', case o.status when 'cancelled' then '✕ বাতিল' else '✓ গৃহীত' end || ' · CRM-এ দেখুন', 'url', v_site || '/admin/orders/' || o.id))) || coalesce(tg_order_kb(o.id), '[]'::jsonb))));
      end if;
    elsif v_data ~ '^sr:\d{1,18}$' then
      v_id := substr(v_data, 4)::bigint;
      select coalesce(nullif(c.full_name,''), c.email) into v_name from support_tickets t join profiles c on c.id = t.customer_id where t.id = v_id;
      if v_name is null then v_ans := 'আলোচনাটি আর নেই (শেষ মেসেজের ২৪ ঘণ্টা পর মুছে যায়)।'; v_alert := true;
      else
        perform tg_api('sendMessage', jsonb_build_object('chat_id', p_chat, 'text', '✍️ ' || v_name || E'-এর জন্য উত্তর লিখুন:\n\n' || v_site || '/admin/support/' || v_id,
          'disable_web_page_preview', true, 'reply_markup', jsonb_build_object('force_reply', true, 'input_field_placeholder', left('উত্তর: ' || v_name, 60))));
      end if;
    end if;
    perform tg_api('answerCallbackQuery', jsonb_strip_nulls(jsonb_build_object('callback_query_id', v_cb->>'id', 'text', v_ans, 'show_alert', v_alert)));
    return;
  end if;

  v_text := trim(coalesce(v_msg->>'text', '')); v_reply := v_msg->'reply_to_message';
  -- শুধু বটের নিজের মেসেজের একদম শেষের লিংক ধরা হয়; কাস্টমারের লেখার ভেতরের লিংক নয়
  if v_reply#>>'{from,id}' = v_bot then v_id := substring(v_reply->>'text' from '/admin/support/(\d{1,18})\s*$')::bigint; end if;
  if v_id is null then
    perform tg_send_to(p_chat, 'কাস্টমারকে উত্তর দিতে তাঁর মেসেজের নিচের "↩️ উত্তর দিন" চাপুন, অথবা মেসেজটি Reply করে লিখুন।' || E'\n\nএই লেখাটি কারও কাছে যায়নি।');
    return;
  end if;
  if v_text = '' then
    perform tg_send_to(p_chat, 'এখান থেকে শুধু লেখা পাঠানো যায়। ছবি, ভয়েস বা ফাইল কাস্টমারের কাছে যায়নি।');
    return;
  end if;
  select coalesce(nullif(c.full_name,''), c.email) into v_name from support_tickets t join profiles c on c.id = t.customer_id where t.id = v_id;
  if v_name is null then
    perform tg_send_to(p_chat, 'উত্তরটি যায়নি: আলোচনাটি মুছে গেছে (শেষ মেসেজের ২৪ ঘণ্টা পর মোছে)। CRM থেকে নতুন মেসেজ দিন।', 'নতুন মেসেজ', v_site || '/admin/support/new');
    return;
  end if;
  begin
    perform support_post(v_id, v_text);
    perform tg_send_to(p_chat, '✓ ' || v_name || '-এর কাছে পাঠানো হয়েছে।' || case when length(v_text) > 4000 then ' (প্রথম ৪০০০ অক্ষর)' else '' end);
  exception when others then perform tg_send_to(p_chat, '✕ উত্তরটি যায়নি: ' || left(sqlerrm, 200));
  end;
end $f$;

-- সাপোর্টের উত্তর Telegram যুক্ত করা কাস্টমারের বটেও যায়
create or replace function public.trg_tg_customer_support()
returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare t support_tickets; v_chat bigint; v_site text;
begin
  select * into t from support_tickets where id = new.ticket_id;
  if t.id is null or new.sender = t.customer_id then return null; end if;
  select chat_id into v_chat from telegram_links where customer_id = t.customer_id;
  if v_chat is null then return null; end if;
  select value into v_site from private_config where key = 'site_url';
  perform tg_send_to(v_chat, E'💬 MAS সাপোর্ট:\n\n' || left(new.body, 3000) || E'\n\nউত্তর দিতে এখানেই লিখুন।', 'CRM-এ দেখুন', v_site || '/support/' || t.id);
  return null;
exception when others then raise warning 'trg_tg_customer_support: %', sqlerrm; return null;
end $f$;
drop trigger if exists support_msg_tg_customer on public.support_messages;
create trigger support_msg_tg_customer after insert on public.support_messages for each row execute function public.trg_tg_customer_support();

revoke all on function public.tg_api(text,jsonb), public.tg_order_kb(uuid), public.tg_support_notify(text,text,text), public.tg_admin_update(jsonb,bigint), public.trg_tg_customer_support() from public, anon, authenticated;

-- আগের ফাংশনে শুধু দরকারি জায়গাটুকু বদল
do $do$
declare d text; n text;
begin
  -- ১. সাপোর্টের খবর উত্তর-বোতামসহ
  d := pg_get_functiondef('public.deliver_notification()'::regprocedure);
  if d not like '%tg_support_notify%' then
    n := replace(d, 'if v_tok is not null and v_chat is not null then', 'if new.kind = ''support'' and new.url like ''/admin/support/%'' then perform tg_support_notify(new.title, new.body, new.url);
    elsif v_tok is not null and v_chat is not null then');
    if n = d then raise exception 'deliver_notification বদলানো যায়নি'; end if;
    execute n;
  end if;

  -- ২. webhook: দুবার আসা বাদ, অ্যাডমিনের বোতাম ও উত্তর, যুক্ত কাস্টমারের লেখা → সাপোর্ট
  d := pg_get_functiondef('public.tg_webhook(text,jsonb)'::regprocedure);
  if d not like '%tg_admin_update%' then
    n := replace(d, '  if p_update ? ''my_chat_member'' then', '  if p_update->>''update_id'' is not null then
    insert into telegram_updates(update_id) values ((p_update->>''update_id'')::bigint) on conflict do nothing;
    if not found then return; end if;
    delete from telegram_updates where at < now() - interval ''3 days'';
  end if;
  select value into v_admin_chat from private_config where key = ''telegram_chat_id'';
  if p_update ? ''callback_query'' then
    if p_update#>>''{callback_query,from,id}'' = v_admin_chat and p_update#>>''{callback_query,message,chat,id}'' = v_admin_chat then
      perform tg_admin_update(p_update, v_admin_chat::bigint);
    end if;
    return;
  end if;
  if p_update ? ''my_chat_member'' then');
    n := replace(n, 'v_site text; v_n int;', 'v_site text; v_n int; v_admin_chat text;');
    n := replace(n, E'    end if;\n  end if;\nend $function$', E'    end if;
  elsif v_text ~ ''^/'' then return;
  elsif v_msg#>>''{from,id}'' = v_admin_chat and v_chat::text = v_admin_chat then
    perform tg_admin_update(p_update, v_chat);
  else
    -- যুক্ত কাস্টমার বটে লিখলে তাঁর সাপোর্ট আলোচনায় যায় (একাধিক অ্যাকাউন্ট হলে শেষে যুক্তটি)
    select l.customer_id into v_cust from telegram_links l join profiles p on p.id = l.customer_id and p.role = ''customer'' where l.chat_id = v_chat order by l.linked_at desc limit 1;
    if v_cust is null then return; end if;
    if v_text = '''' then perform tg_send_to(v_chat, ''এখানে শুধু লেখা পাঠানো যায়।''); return; end if;
    perform set_config(''request.jwt.claim.sub'', v_cust::text, true);
    perform set_config(''request.jwt.claims'', jsonb_build_object(''sub'', v_cust, ''role'', ''authenticated'')::text, true);
    perform support_post(null, v_text);
    perform tg_send_to(v_chat, ''✓ আপনার মেসেজ সাপোর্টে পৌঁছেছে। উত্তর এখানেই পাবেন।'');
  end if;\nend $function$');
    if n not like '%tg_admin_update(p_update, v_chat)%' or n not like '%v_admin_chat text;%' or n not like '%telegram_updates%' then raise exception 'tg_webhook বদলানো যায়নি'; end if;
    execute n;
  end if;

  -- ৩. Telegram যেন বোতাম-চাপও পাঠায়
  d := pg_get_functiondef('public.tg_set_webhook()'::regprocedure);
  if d not like '%callback_query%' then
    n := replace(d, 'jsonb_build_array(''message'',''my_chat_member'')', 'jsonb_build_array(''message'',''callback_query'',''my_chat_member'')');
    if n = d then raise exception 'tg_set_webhook বদলানো যায়নি'; end if;
    execute n;
  end if;
end $do$;
