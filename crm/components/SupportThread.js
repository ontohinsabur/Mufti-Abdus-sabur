import Link from 'next/link';
import { chatClock, chatDay, dayKey } from '@/lib/chatTime';
import ChatScroll from '@/components/ChatScroll';

// চ্যাটের বার্তা: দিন অনুযায়ী ভাগ, নিজের বার্তা ডানে, অন্যের বাঁয়ে; একই জনের পরপর বার্তা একসাথে
// otherReadAt: অন্য পক্ষ শেষ কখন পড়েছেন — নিজের বার্তায় ✓✓ দেখাতে
export default function SupportThread({ msgs, me, orders = {}, admin = false, otherReadAt, showStaff = false, customerId }) {
  const list = msgs || [];
  const read = otherReadAt ? new Date(otherReadAt) : null;
  return (
    <ChatScroll count={list.length}>
      {!list.length && <div className="chat-empty">💬<p>এখনো কোনো বার্তা নেই।</p></div>}
      {list.map((m, i) => {
        const prev = list[i - 1], next = list[i + 1];
        const mine = m.sender === me;
        const newDay = !prev || dayKey(prev.created_at) !== dayKey(m.created_at);
        const first = newDay || prev.sender !== m.sender;
        const last = !next || next.sender !== m.sender || dayKey(next.created_at) !== dayKey(m.created_at);
        const o = m.order_id && orders[m.order_id];
        const seen = mine && read && read >= new Date(m.created_at);
        return (
          <div key={m.id} className="chat-item">
            {newDay && <div className="chat-day"><span>{chatDay(m.created_at)}</span></div>}
            <div className={`msg ${mine ? 'me' : 'them'} ${first ? 'first' : ''} ${last ? 'last' : ''}`}>
              <div className="msg-b">
                {!admin && !mine && first && <div className="msg-who">{showStaff && m.sender_name ? `${m.sender_name} · MAS সাপোর্ট` : 'MAS সাপোর্ট'}</div>}
                {admin && !mine && customerId && m.sender !== customerId && first && <div className="msg-who">{m.sender_name || 'টিম'}</div>}
                {o && (
                  <Link className="msg-order" href={`${admin ? '/admin/orders' : '/orders'}/${m.order_id}`}>
                    <span>📦</span><span><b>অর্ডার #{o.order_no}</b>{o.service_name && <small>{o.service_name}</small>}</span>
                  </Link>
                )}
                <span className="msg-text">{m.body}</span>
                <span className="msg-meta">{chatClock(m.created_at)}{mine && <em className={seen ? 'seen' : ''} title={seen ? 'দেখেছেন' : 'পাঠানো হয়েছে'}>{seen ? '✓✓' : '✓'}</em>}</span>
              </div>
            </div>
          </div>
        );
      })}
    </ChatScroll>
  );
}
