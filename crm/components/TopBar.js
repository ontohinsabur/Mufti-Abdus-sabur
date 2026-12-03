import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import Icon from './Icon';
import ThemeToggle from './ThemeToggle';
import Presence from '@/components/Presence';
import NotifyLive from './NotifyLive';
import InstallApp from './InstallApp';
import { orderMenu } from '@/lib/adminMenu';

// App shell in the old MAS CRM style: left sidebar, top actions, mobile bottom bar.
const CUSTOMER = [
  ['/dashboard', 'হোম', 'home'], ['/orders/new', 'নতুন অর্ডার', 'plus'], ['/orders', 'অর্ডার', 'orders'],
  ['/payments', 'পেমেন্ট', 'pay'], ['/ledger', 'হিসাবের খাতা', 'book'], ['/wallet', 'ব্যালেন্স', 'wallet'],
  ['/support', 'সাপোর্ট', 'chat'], ['/notifications', 'নোটিফিকেশন', 'bell'], ['/notices', 'বিজ্ঞপ্তি', 'mega'], ['/profile', 'প্রোফাইল', 'user'],
];

export default async function TopBar({ profile, active }) {
  const admin = profile?.role === 'admin';
  const base = (h) => h.split(/[?#]/)[0];
  const isOn = (h) => active === h || (active && active === base(h) && h === base(h));
  let unread = 0, links = CUSTOMER;
  if (profile?.id) {
    const supabase = await createClient();
    const [{ count }, menu] = await Promise.all([
      supabase.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', profile.id).is('read_at', null),
      admin ? supabase.from('settings').select('value').eq('key', 'admin_menu').maybeSingle() : Promise.resolve({ data: null }),
    ]);
    unread = count || 0;
    if (admin) links = orderMenu(menu.data?.value?.order);
  } else if (admin) links = orderMenu();
  const name = profile?.full_name || profile?.email || '';
  const ini = (name.trim().slice(0, 2) || 'M').toUpperCase();
  const home = admin ? '/admin' : '/dashboard';
  const newOrder = admin ? '/admin/orders/new' : '/orders/new';
  const bottom = admin
    ? [['/admin', 'হোম', 'home'], ['/admin/orders', 'অর্ডার', 'orders'], [newOrder, 'অর্ডার করুন', 'plus'], ['/admin/payments', 'পেমেন্ট', 'pay'], ['/admin/support', 'সাপোর্ট', 'chat']]
    : [['/dashboard', 'হোম', 'home'], ['/orders', 'অর্ডার', 'orders'], [newOrder, 'অর্ডার করুন', 'plus'], ['/payments', 'পেমেন্ট', 'pay'], ['/support', 'সাপোর্ট', 'chat']];

  return (
    <>
      <input type="checkbox" id="navtoggle" className="navtoggle" aria-hidden="true" />
      <label htmlFor="navtoggle" className="nav-scrim" aria-hidden="true" />
      <aside className="sidebar noprint">
        <Link href={home} className="sb-brand">
          <span className="sb-logo">m</span>
          <span><b>MAS CRM</b><small>{admin ? 'অ্যাডমিন প্যানেল' : 'কাস্টমার প্যানেল'}</small></span>
        </Link>
        <nav className="sb-nav">
          {links.map(([href, label, icon]) => (
            <Link key={href} href={href} className={isOn(href) ? 'on' : ''}>
              <Icon name={icon} />{label}
              {href === '/notifications' && unread > 0 && <em>{unread > 99 ? '৯৯+' : unread.toLocaleString('bn-BD')}</em>}
            </Link>
          ))}
        </nav>
        <div className="sb-user">
          <span className="sb-av">{ini}</span>
          <span className="sb-who"><b>{name}</b><small>{admin ? 'অ্যাডমিন' : 'কাস্টমার'}</small></span>
          <form action="/auth/signout" method="post"><button className="icon-plain" aria-label="লগআউট" title="লগআউট"><Icon name="logout" /></button></form>
        </div>
      </aside>

      <header className="topactions noprint">
        <label htmlFor="navtoggle" className="icon-btn menu-btn" aria-label="মেনু"><Icon name="menu" /></label>
        <Link href={home} className="ta-brand"><span className="sb-logo sm">m</span><b>MAS CRM</b></Link>
        <span className="ta-space" />
        <InstallApp />
        <ThemeToggle />
        <Link href="/notifications" className="icon-btn bell" aria-label="নোটিফিকেশন">
          <Icon name="bell" />{unread > 0 && <span className="count">{unread > 99 ? '৯৯+' : unread.toLocaleString('bn-BD')}</span>}
        </Link>
        <Link href={newOrder} className="btn-new"><Icon name="plus" size={20} /><span>নতুন অর্ডার</span></Link>
      </header>

      <NotifyLive userId={profile?.id} />
      <Presence userId={profile?.id} />
      <nav className="bottombar noprint">
        {bottom.map(([href, label, icon], i) => (
          <Link key={href} href={href} className={`${i === 2 ? 'fab' : ''} ${active === base(href) && i !== 2 ? 'on' : ''}`}>
            <span><Icon name={icon} size={i === 2 ? 26 : 22} /></span><small>{label}</small>
          </Link>
        ))}
      </nav>
    </>
  );
}
