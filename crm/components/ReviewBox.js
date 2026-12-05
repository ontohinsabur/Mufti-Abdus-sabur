'use client';
import { useActionState, useState } from 'react';
import { submitReview } from '@/app/orders/review-actions';

const LBL = ['', 'ভালো লাগেনি', 'মোটামুটি', 'ভালো', 'খুব ভালো', 'অসাধারণ'];

// কাজ শেষে কাস্টমারের ⭐ রিভিউ (admin=true হলে শুধু দেখায়)
export default function ReviewBox({ orderId, review, admin = false }) {
  const [s, act, busy] = useActionState(submitReview, null);
  const [r, setR] = useState(review?.rating || 0);
  const [edit, setEdit] = useState(!review);
  if (admin) {
    if (!review) return null;
    return (
      <section className="od-card rvw">
        <h2>⭐ কাস্টমারের রিভিউ</h2>
        <div className="rvw-stars big">{'★'.repeat(review.rating)}<span>{'★'.repeat(5 - review.rating)}</span></div>
        <b>{LBL[review.rating]}</b>
        {review.comment && <p className="rvw-c">“{review.comment}”</p>}
      </section>
    );
  }
  return (
    <section className="od-card rvw" id="review">
      <h2>{review && !edit ? 'আপনার রিভিউ' : 'কাজটি কেমন হলো?'}</h2>
      {s?.ok ? <div className="alert ok">{s.ok}</div> : review && !edit ? (
        <>
          <div className="rvw-stars big">{'★'.repeat(review.rating)}<span>{'★'.repeat(5 - review.rating)}</span></div>
          {review.comment && <p className="rvw-c">“{review.comment}”</p>}
          <button type="button" className="btn sm ghost" onClick={() => setEdit(true)}>বদলান</button>
        </>
      ) : (
        <form action={act}>
          <input type="hidden" name="id" value={orderId} /><input type="hidden" name="rating" value={r} />
          <div className="rvw-pick">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className={n <= r ? 'on' : ''} onClick={() => setR(n)} aria-label={`${n} তারকা`}>★</button>)}</div>
          <small className="muted">{r ? LBL[r] : 'তারকা চাপুন'}</small>
          <textarea name="comment" rows={3} defaultValue={review?.comment || ''} placeholder="কিছু বলতে চাইলে লিখুন (ঐচ্ছিক)" />
          <button className="btn" disabled={busy || !r}>{busy ? 'পাঠানো হচ্ছে…' : 'মতামত পাঠান'}</button>
          {s?.err && <div className="alert err">{s.err}</div>}
        </form>
      )}
    </section>
  );
}
