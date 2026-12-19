-- Speed (Dec 2026): RLS policies check the login once per query instead of once per row,
-- and foreign-key columns get indexes. Same rules as before; no data is changed or removed.
begin;

-- 1) RLS: auth.uid() / is_admin() / is_super() wrapped in (select ...) so Postgres evaluates them once
alter policy "approvals read" on public.approval_requests using (((select is_super()) OR (requested_by = (select auth.uid()))));
alter policy "audit insert" on public.audit_log with check ((actor = (select auth.uid())));
alter policy "rates own read" on public.customer_rates using (((customer_id = (select auth.uid())) OR (select is_admin())));
alter policy "pages owner or admin" on public.facebook_pages using (((customer_id = (select auth.uid())) OR (select is_admin()))) with check (((customer_id = (select auth.uid())) OR (select is_admin())));
alter policy "notif own read" on public.notifications using ((user_id = (select auth.uid())));
alter policy "notif own update" on public.notifications using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "events read" on public.order_events using (((select is_admin()) OR (EXISTS ( SELECT 1 FROM orders o WHERE ((o.id = order_events.order_id) AND (o.customer_id = (select auth.uid())))))));
alter policy "rev read" on public.order_reviews using (((customer_id = (select auth.uid())) OR (select is_admin())));
alter policy "orders read" on public.orders using (((customer_id = (select auth.uid())) OR (select is_admin())));
alter policy "alloc read" on public.payment_allocations using (((select is_admin()) OR (EXISTS ( SELECT 1 FROM payments p WHERE ((p.id = payment_allocations.payment_id) AND (p.customer_id = (select auth.uid())))))));
alter policy "payments read" on public.payments using (((customer_id = (select auth.uid())) OR (select is_admin())));
alter policy "presence admin read" on public.presence using (((select is_admin()) OR (user_id = (select auth.uid()))));
alter policy "own profile edit" on public.profiles using (((id = (select auth.uid())) OR (select is_admin()))) with check (((id = (select auth.uid())) OR (select is_admin())));
alter policy "own profile read" on public.profiles using (((id = (select auth.uid())) OR (select is_admin())));
alter policy "push own" on public.push_subscriptions using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));
alter policy "devices read" on public.staff_devices using (((select is_super()) OR (user_id = (select auth.uid()))));
alter policy "msgs read" on public.support_messages using (((select is_admin()) OR (EXISTS ( SELECT 1 FROM support_tickets t WHERE ((t.id = support_messages.ticket_id) AND (t.customer_id = (select auth.uid())))))));
alter policy "tickets read" on public.support_tickets using (((customer_id = (select auth.uid())) OR (select is_admin())));
alter policy "wreq read" on public.wallet_requests using (((customer_id = (select auth.uid())) OR (select is_admin())));
alter policy "wallet read" on public.wallet_tx using (((customer_id = (select auth.uid())) OR (select is_admin())));

-- 2) indexes on foreign-key columns (tables are small, so these build instantly)
create index if not exists approval_requests_decided_by_idx on approval_requests (decided_by);
create index if not exists approval_requests_requested_by_idx on approval_requests (requested_by);
create index if not exists audit_log_actor_idx on audit_log (actor);
create index if not exists customer_rates_service_id_idx on customer_rates (service_id);
create index if not exists notices_created_by_idx on notices (created_by);
create index if not exists order_events_actor_idx on order_events (actor);
create index if not exists order_reviews_customer_id_idx on order_reviews (customer_id);
create index if not exists orders_assigned_to_idx on orders (assigned_to);
create index if not exists orders_created_by_idx on orders (created_by);
create index if not exists orders_page_id_idx on orders (page_id);
create index if not exists orders_service_id_idx on orders (service_id);
create index if not exists orders_split_child_idx on orders (split_child);
create index if not exists orders_split_parent_idx on orders (split_parent);
create index if not exists payments_created_by_idx on payments (created_by);
create index if not exists payments_verified_by_idx on payments (verified_by);
create index if not exists profiles_approved_by_idx on profiles (approved_by);
create index if not exists profiles_assigned_staff_idx on profiles (assigned_staff);
create index if not exists push_subscriptions_user_id_idx on push_subscriptions (user_id);
create index if not exists quick_replies_created_by_idx on quick_replies (created_by);
create index if not exists sms_devices_created_by_idx on sms_devices (created_by);
create index if not exists sms_transactions_device_id_idx on sms_transactions (device_id);
create index if not exists staff_invites_invited_by_idx on staff_invites (invited_by);
create index if not exists support_messages_order_id_idx on support_messages (order_id);
create index if not exists support_messages_sender_idx on support_messages (sender);
create index if not exists support_tickets_order_id_idx on support_tickets (order_id);
create index if not exists wallet_requests_customer_id_idx on wallet_requests (customer_id);
create index if not exists wallet_requests_processed_by_idx on wallet_requests (processed_by);
create index if not exists wallet_tx_created_by_idx on wallet_tx (created_by);
create index if not exists wallet_tx_order_id_idx on wallet_tx (order_id);
create index if not exists wallet_tx_payment_id_idx on wallet_tx (payment_id);

commit;
