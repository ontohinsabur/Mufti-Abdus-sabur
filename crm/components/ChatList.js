import Link from 'next/link';
import VerifiedBadge from '@/components/VerifiedBadge';
import { chatListTime, initials, presence } from '@/lib/chatTime';

// হোয়াটসঅ্যাপ/মেসেঞ্জারের মতো আলোচনার তালিকা
// admin: প্রতিটি সারিতে কাস্টমারের নাম; কাস্টমার: বিষয়
export default function ChatList({ tickets, me, admin, base, empty = 'এখনো কোনো আলোচনা নেই।', seen = {}, adminSeen }) {
  if (!tickets?.length) return <div className="chat-empty">💬<p>{empty}</p></div>;
  return (
    <div className="chat-list">
      {tickets.map((t) => {
        const c = t.profiles;
        const title = admin ? (c?.full_name || c?.email || 'কাস্টমার') : t.subject;
        const readAt = admin ? t.admin_read_at : t.customer_read_at;
        const unread = t.last_sender && t.last_sender !== me && (!readAt || new Date(readAt) < new Date(t.last_message_at));
        const mine = t.last_sender === me;
        const preview = (mine ? 'আপনি: ' : '') + (t.last_message || '');
        return (
          <Link key={t.id} href={`${base}/${t.id}`} className={`chat-row ${unread ? 'unread' : ''}`}>
            <span className={`chat-av ${admin ? '' : 'brand'} ${presence(admin ? seen[t.customer_id] : adminSeen).online ? 'on' : ''}`}>{admin ? initials(title) : 'm'}</span>
            <span className="chat-main">
              <span className="chat-top">
                <b>{title}{admin && <VerifiedBadge profile={c} size={14} />}</b>
                <time>{chatListTime(t.last_message_at)}</time>
              </span>
              {admin && <span className="chat-subject">{t.subject}{t.status === 'closed' ? ' · বন্ধ' : ''}</span>}
              <span className="chat-bottom">
                <span className="chat-preview">{preview}</span>
                {unread && <i className="chat-dot" aria-label="নতুন বার্তা" />}
              </span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}
