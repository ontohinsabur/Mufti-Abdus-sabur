-- ২৯ ডিসেম্বর ২০২৬: শেষ বার্তার ২৪ ঘণ্টা পর সাপোর্ট আলোচনা, সব বার্তা ও নোটিফিকেশন মুছে যায় (প্রতি ঘণ্টার ১০ মিনিটে)
create or replace function public.support_cleanup(p_hours integer default 24) returns integer language plpgsql security definer set search_path to 'public' as $function$
declare v_ids bigint[]; v_n int;
begin
  with d as (delete from support_tickets where last_message_at < now() - make_interval(hours => greatest(p_hours, 1)) returning id)
  select array_agg(id) into v_ids from d;
  v_n := coalesce(array_length(v_ids, 1), 0);
  if v_n > 0 then
    delete from notifications where kind = 'support'
      and url in (select u from unnest(v_ids) i cross join lateral (values ('/support/' || i), ('/admin/support/' || i)) v(u));
    insert into audit_log(actor, action, target, details) values (null, 'support_cleanup', 'support', jsonb_build_object('tickets', v_n));
  end if;
  return v_n;
end $function$;
revoke all on function public.support_cleanup(integer) from public, anon, authenticated;
select cron.schedule('support-cleanup', '10 * * * *', 'select public.support_cleanup(24)');
