import { isStaff, can, menuFor, ROLE_LABEL, MENU_PERM } from '@/lib/perms';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import Icon from './Icon';
import Greeting from './Greeting';
import ThemeToggle from './ThemeToggle';
import Presence from '@/components/Presence';
import PushPrompt from '@/components/PushPrompt';
import NotifyLive from './NotifyLive';
import NotifyBell from './NotifyBell';
import InstallApp from './InstallApp';
import DeviceCheck from './DeviceCheck';
import { DESKTOP_ONLY, orderMenu } from '@/lib/adminMenu';
import { MAIN_SITE } from '@/lib/config';

// App shell in the old MAS CRM style: left sidebar, top actions, mobile bottom bar.
const CUSTOMER = [
  ['/dashboard', 'হোম', 'home'], ['/orders/new', 'নতুন অর্ডার', 'plus'], ['/orders', 'অর্ডার', 'orders'],
  ['/payments', 'পেমেন্ট', 'pay'], ['/invoices', 'ইনভয়েস', 'invoice'], ['/ledger', 'হিসাবের খাতা', 'book'], ['/wallet', 'ব্যালেন্স', 'wallet'],
  ['/support', 'সাপোর্ট', 'chat'], ['/notifications/all', 'নোটিফিকেশন', 'bell'], ['/notices', 'বিজ্ঞপ্তি', 'mega'], ['/profile', 'প্রোফাইল', 'user'],
];

export default async function TopBar({ profile, active, greet = false, greetNote }) {
  const admin = isStaff(profile);
  const base = (h) => h.split(/[?#]/)[0];
  const isOn = (h) => active === h || (active && active === base(h) && h === base(h));
  let unread = 0, chatUnread = 0, links = CUSTOMER;
  if (profile?.id) {
    const supabase = await createClient();
    const [{ count }, menu, { data: tk }] = await Promise.all([
      supabase.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', profile.id).is('read_at', null),
      admin ? supabase.from('settings').select('value').eq('key', 'admin_menu').maybeSingle() : Promise.resolve({ data: null }),
      supabase.from('support_tickets').select('last_sender, last_message_at, admin_read_at, customer_read_at').eq('status', 'open').neq('last_sender', profile.id).limit(200),
    ]);
    // না দেখা আলোচনা: শেষ বার্তা অন্যজনের, আর আমি তার পরে খুলিনি
    chatUnread = (tk || []).filter((t) => { const r = admin ? t.admin_read_at : t.customer_read_at; return t.last_sender && (!r || new Date(r) < new Date(t.last_message_at)); }).length;
    unread = count || 0;
    if (admin) links = menuFor(profile, orderMenu(menu.data?.value?.order));
    if (admin && profile.role !== 'admin') links = [links[0], ['/admin/my', 'আমার কাজ', 'check'], ...links.slice(1)];
  } else if (admin) links = menuFor(profile, orderMenu());
  const name = profile?.full_name || profile?.email || '';
  const ini = (name.trim().slice(0, 2) || 'M').toUpperCase();
  const home = admin ? '/admin' : '/dashboard';
  const newOrder = admin ? '/admin/orders/new' : '/orders/new';
  const bottom = admin
    ? [['/admin', 'হোম', 'home'], ['/admin/orders', 'অর্ডার', 'orders'], can(profile, 'orders.manage') ? [newOrder, 'অর্ডার করুন', 'plus'] : ['/admin/my', 'আমার কাজ', 'check'], can(profile, 'pay.verify') ? ['/admin/payments', 'পেমেন্ট', 'pay'] : ['/admin/customers', 'কাস্টমার', 'users'], ['/admin/support', 'সাপোর্ট', 'chat']]
    : [['/dashboard', 'হোম', 'home'], ['/orders', 'অর্ডার', 'orders'], [newOrder, 'অর্ডার করুন', 'plus'], ['/payments', 'পেমেন্ট', 'pay'], ['/support', 'সাপোর্ট', 'chat']];

  return (
    <>
      <input type="checkbox" id="navtoggle" className="navtoggle" aria-hidden="true" />
      <label htmlFor="navtoggle" className="nav-scrim" aria-hidden="true" />
      <aside className="sidebar noprint">
        <Link href={home} className="sb-brand">
          <span className="sb-logo">m</span>
          <span><b>MAS CRM</b><small>{admin ? (profile.role === 'admin' ? 'অ্যাডমিন প্যানেল' : ROLE_LABEL[profile.role] + ' প্যানেল') : 'কাস্টমার প্যানেল'}</small></span>
        </Link>
        <nav className="sb-nav">
          {links.map(([href, label, icon]) => (
            <Link key={href} href={href} className={`${isOn(href) ? 'on' : ''}${DESKTOP_ONLY.includes(href) ? ' pc-only' : ''}`}>
              <Icon name={icon} />{label}
              {href === '/notifications/all' && unread > 0 && <em>{unread > 99 ? '৯৯+' : unread.toLocaleString('bn-BD')}</em>}
              {/\/support$/.test(href) && chatUnread > 0 && <em>{chatUnread.toLocaleString('bn-BD')}</em>}
            </Link>
          ))}
        </nav>
        <div className="sb-user">
          <span className="sb-av">{ini}</span>
          <span className="sb-who"><b>{name}</b><small>{ROLE_LABEL[profile?.role] || 'কাস্টমার'}</small></span>
          <form action="/auth/signout" method="post"><button className="icon-plain" aria-label="লগআউট" title="লগআউট"><Icon name="logout" /></button></form>
        </div>
      </aside>

      <header className="topactions noprint">
        <label htmlFor="navtoggle" className="icon-btn menu-btn" aria-label="মেনু"><Icon name="menu" /></label>
        <Link href={home} className="ta-brand"><span className="sb-logo sm">m</span><b>MAS CRM</b></Link>
        {greet && profile && <Greeting profile={profile} note={greetNote} top />}
        <span className="ta-space" />
        <a href={MAIN_SITE} target="_blank" rel="noopener" className="icon-btn site" aria-label="মূল ওয়েবসাইট খুলুন" title="মূল ওয়েবসাইট খুলুন"><Icon name="globe" /><span>ওয়েবসাইট</span></a>
        <InstallApp />
        <ThemeToggle />
        {profile?.id ? <NotifyBell userId={profile.id} unread={unread} /> : (
          <Link href="/notifications/all" className="icon-btn bell" aria-label="নোটিফিকেশন"><Icon name="bell" /></Link>
        )}
        {(!admin || can(profile, 'orders.manage')) && <Link href={newOrder} className="btn-new"><Icon name="plus" size={20} /><span>নতুন অর্ডার</span></Link>}
      </header>

      <NotifyLive userId={profile?.id} />
      <Presence userId={profile?.id} />
      {admin && <DeviceCheck />}
      {profile?.id && <PushPrompt admin={admin} />}
      <nav className="bottombar noprint">
        {bottom.map(([href, label, icon], i) => (
          <Link key={href} href={href} className={`${i === 2 ? 'fab' : ''} ${active === base(href) && i !== 2 ? 'on' : ''}`}>
            <span className="bb-ic"><Icon name={icon} size={i === 2 ? 26 : 22} />{icon === 'chat' && chatUnread > 0 && <i className="bb-badge">{chatUnread > 9 ? '9+' : chatUnread}</i>}</span><small>{label}</small>
          </Link>
        ))}
      </nav>
    </>
  );
}
