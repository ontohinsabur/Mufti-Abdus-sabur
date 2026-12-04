import Link from 'next/link';
import { chatListTime } from '@/lib/chatTime';

// এই অর্ডার নিয়ে সাপোর্ট আলোচনা
export default function OdTalk({ tickets, admin, newHref, me, orderId }) {
  const base = admin ? '/admin/support' : '/support';
  const href = tickets[0] ? `${base}/${tickets[0].id}?o=${orderId}` : newHref;
  return (
    <div className="od-card">
      <div className="panel-h" style={{ marginBottom: 10 }}>
        <h2 style={{ margin: 0 }}>এই অর্ডার নিয়ে আলোচনা</h2>
        <Link href={href} className="btn sm">✎ এই অর্ডার নিয়ে লিখুন</Link>
      </div>
      {!tickets.length ? <p className="muted">এই অর্ডার নিয়ে এখনো কোনো মেসেজ হয়নি।</p> : (
        <div className="chat-list">
          {tickets.map((t) => {
            const readAt = admin ? t.admin_read_at : t.customer_read_at;
            const unread = t.last_sender && t.last_sender !== me && (!readAt || new Date(readAt) < new Date(t.last_message_at));
            return (
              <Link key={t.id} href={`${admin ? '/admin/support' : '/support'}/${t.id}`} className={`chat-row ${unread ? 'unread' : ''}`}>
                <span className="chat-av brand">💬</span>
                <span className="chat-main">
                  <span className="chat-top"><b>{admin ? 'কাস্টমারের সাথে আলোচনা' : 'MAS সাপোর্ট'}</b><time>{chatListTime(t.last_message_at)}</time></span>
                  <span className="chat-bottom"><span className="chat-preview">{t.last_sender === me ? 'আপনি: ' : ''}{t.last_message}</span>{unread && <i className="chat-dot" />}</span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
