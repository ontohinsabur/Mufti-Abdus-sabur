import PrintButton from './PrintButton';
import { METHOD } from './PayMethod';

// নতুন ইনভয়েস (A4) — লোগোর নেভি-নীল রঙে; প্রিন্ট/PDF এক পাতায়
const tk = (n) => `৳${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dd = (x) => new Date(x).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
const MCLS = { bkash: 'bk', nagad: 'ng', rocket: 'rk', bank: 'bn', cash: 'cs', wallet: 'wl' };

export default function InvoiceView({ o, allocs, biz, admin, pay }) {
  const b = { name: 'Mufti Abdus Sabur', tagline: 'Facebook Ads Service', phone: '01927949015', email: 'info@muftiabdussabur.com', site: 'https://muftiabdussabur.com/', ...(biz || {}) };
  const c = o.profiles || {};
  const total = Number(o.total_bdt || 0);
  const paid = Number(o.paid_amount || 0);
  const cancelled = o.status === 'cancelled';
  const due = cancelled ? 0 : Math.max(0, total - paid);
  const st = cancelled ? ['CANCELLED', 'x'] : due <= 0.009 ? ['PAID', 'paid'] : paid > 0 ? ['PARTIAL', 'part'] : ['DUE', 'due'];
  const pays = [...(allocs || [])].sort((x, y) => new Date(x.payments.verified_at || x.payments.created_at) - new Date(y.payments.verified_at || y.payments.created_at));
  const usd = o.spent_usd ?? o.budget_usd;
  const back = admin ? `/admin/orders/${o.id}` : `/orders/${o.id}`;
  const ways = ['bkash', 'nagad', 'rocket'].filter((k) => pay?.[k]?.enabled && pay[k].number).map((k) => `${METHOD[k]}: ${pay[k].number}`);
  const run = o.run_start ? `${dd(o.run_start)}${o.run_end ? ` – ${dd(o.run_end)}` : ''}` : null;
  return (
    <main className="iv-app">
      <style>{CSS}</style>
      <div className="iv-tools no-print">
        <a className="iv-tbtn" href={admin ? back : '/invoices'}>← {admin ? 'অর্ডারে ফিরে যান' : 'সব ইনভয়েস'}</a>
        <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {!admin && due > 0.009 && <a className="iv-tbtn pay" href="/payments">💳 ৳{Math.round(due).toLocaleString('en-US')} পরিশোধ</a>}
          <PrintButton label="⬇ PDF ডাউনলোড" />
        </span>
      </div>
      <article className="iv-paper">
        <div className="iv-bar"><span /></div>
        <div className="iv-in">
          <header className="iv-head">
            <div className="iv-brand"><img src="/brand-logo.svg" alt={b.name} /><small>{b.tagline} · {b.site.replace(/^https?:\/\//, '').replace(/\/$/, '')}</small></div>
            <div className="iv-no"><b>INVOICE</b><strong>{o.invoice_no || `#${o.order_no}`}</strong><small>তারিখ: {dd(o.created_at)} · অর্ডার #{o.order_no}</small></div>
          </header>

          <section className="iv-sum">
            <div><small>মোট বিল</small><b>{tk(total)}</b></div>
            <div><small>পরিশোধিত</small><b className="ok">{tk(paid)}</b></div>
            <div className={`iv-due ${st[1]}`}><span><small>{cancelled ? 'অবস্থা' : 'বাকি'}</small><b>{cancelled ? 'বাতিল' : tk(due)}</b></span><em className={`iv-stamp ${st[1]}`}>{st[0]}</em></div>
          </section>

          <section className="iv-two">
            <div className="iv-box">
              <small className="iv-cap">BILL TO · গ্রাহক</small>
              <b>{c.full_name || c.email}</b>
              {(c.whatsapp || c.phone) && <span>WhatsApp: {c.whatsapp || c.phone}</span>}
              <span>{c.email}</span>
            </div>
            <div className="iv-box">
              <small className="iv-cap">SERVICE · সেবা</small>
              <b>{o.service_name}</b>
              {o.page_name && <span>ফেসবুক পেজ: {o.page_name}</span>}
              {run && <span>এড চলেছে: {run}</span>}
              {o.post_url && <span className="iv-url">{o.post_url}</span>}
            </div>
          </section>

          <div className="iv-table">
            <div className="iv-tr iv-th"><span>বিবরণ</span><span className="r">বাজেট</span><span className="c">সময়</span><span className="r">রেট</span><span className="r">মোট</span></div>
            <div className="iv-tr">
              <span><b>{o.service_name}</b><small>{usd != null ? (o.spent_usd != null ? 'আসল খরচ অনুযায়ী বিল' : 'বাজেট অনুযায়ী বিল') : 'নির্ধারিত মূল্য'}</small></span>
              <span className="r">{usd != null ? `$${Number(usd).toFixed(2)}` : '—'}</span>
              <span className="c">{o.duration_days ? `${o.duration_days} দিন` : '—'}</span>
              <span className="r">{o.rate_bdt_per_usd ? `৳${Number(o.rate_bdt_per_usd)}/$` : '—'}</span>
              <b className="r">{tk(total)}</b>
            </div>
          </div>

          <section className="iv-fin">
            <div className="iv-left">
              <small className="iv-cap">PAYMENTS · পেমেন্টের হিসাব</small>
              {pays.length ? (
                <div className="iv-pays">
                  {pays.map((a, i) => (
                    <div key={i}><em className={`iv-m ${MCLS[a.payments.method] || 'cs'}`}>{a.payments.method === 'wallet' ? 'ব্যালেন্স' : METHOD[a.payments.method] || a.payments.method}</em>
                      <span>#{a.payments.payment_no} · {dd(a.payments.verified_at || a.payments.created_at)}{a.payments.trx_id ? ` · TrxID ${a.payments.trx_id}` : ''}</span><b>{tk(a.amount)}</b></div>
                  ))}
                </div>
              ) : <p className="iv-none">{o.pay_later ? 'Pay Later — এখনো কোনো পেমেন্ট আসেনি' : 'এখনো কোনো পেমেন্ট আসেনি'}</p>}
              {due > 0.009 && (
                <div className="iv-how">
                  <b>বাকি টাকা যেভাবে দেবেন</b>
                  {ways.length > 0 && <span>{ways.join(' · ')} (Send Money করে TrxID দিন)</span>}
                  <span>অনলাইনে: crm.muftiabdussabur.com/payments</span>
                </div>
              )}
            </div>
            <div className="iv-calc">
              <small className="iv-cap">SUMMARY · হিসাব</small>
              <div><span>সেবার মূল্য</span><span>{tk(total)}</span></div>
              <div><span>অতিরিক্ত চার্জ</span><span>{tk(0)}</span></div>
              <div><span>পরিশোধিত</span><span className="ok">− {tk(Math.min(paid, total))}</span></div>
              <div className="iv-grand"><b>{cancelled ? 'বাতিল' : due > 0.009 ? 'বাকি' : 'সম্পূর্ণ পরিশোধিত'}</b><b className={due > 0.009 ? 'bad' : 'ok'}>{tk(due)}</b></div>
              {due > 0.009 && o.pay_later && o.due_date && <small className="iv-dd">শেষ তারিখ: {dd(o.due_date)} (Pay Later)</small>}
            </div>
          </section>

          <section className="iv-note">
            <b>গুরুত্বপূর্ণ তথ্য</b>
            <p>এড চালু হওয়ার পর ফেসবুকের নীতিমালা অনুযায়ী ফলাফল ভিন্ন হতে পারে। অব্যবহৃত বাজেট আপনার ব্যালেন্সে ফেরত যায়। যেকোনো প্রশ্নে WhatsApp বা CRM-এর সাপোর্টে যোগাযোগ করুন।</p>
          </section>
        </div>
        <footer className="iv-foot">
          <div><b>{b.name}</b><span>{b.phone} · {b.email}</span><span>{b.site.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span></div>
          <div className="r"><b>ধন্যবাদ!</b><span>Thank you for your business</span></div>
        </footer>
      </article>
    </main>
  );
}

const CSS = `
@import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap");
body{background:#e9edf5!important}
.iv-app{padding:18px 12px 40px;min-height:100vh;background:#e9edf5;color:#0f172a}
.iv-tools{max-width:210mm;margin:0 auto 12px;display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap}
.iv-tbtn,.iv-tools .btn{display:inline-flex;align-items:center;gap:6px;padding:10px 18px;border-radius:10px;font-weight:700;border:1px solid #cbd5e1;background:#fff;color:#080F3D;text-decoration:none;cursor:pointer;font:700 14px/1.2 Inter,"SolaimanLipi",sans-serif}
.iv-tools .btn{background:#080F3D;color:#fff;border:0}
.iv-tbtn.pay{background:#2867F6;color:#fff;border:0}
.iv-paper{box-sizing:border-box;width:210mm;max-width:100%;min-height:297mm;margin:auto;background:#fff;border-radius:3mm;box-shadow:0 6px 24px rgba(8,15,61,.08);display:flex;flex-direction:column;overflow:hidden;font:10pt/1.55 Inter,"SolaimanLipi","Noto Sans Bengali",sans-serif}
.iv-paper *{box-sizing:border-box}
.iv-bar{height:2.2mm;background:#080F3D;display:flex}.iv-bar span{width:48mm;background:#2867F6}
.iv-in{padding:9mm 12mm 0;display:flex;flex-direction:column;gap:5mm;flex:1}
.iv-head{display:flex;justify-content:space-between;align-items:flex-start;gap:6mm}
.iv-brand{display:flex;flex-direction:column;gap:1.5mm}.iv-brand img{width:66mm;height:14.5mm;object-fit:contain;object-position:left}
.iv-brand small{font-size:8.5pt;color:#475569}
.iv-no{text-align:right;display:flex;flex-direction:column;gap:.8mm}
.iv-no b{font-size:24pt;letter-spacing:3px;color:#080F3D;font-weight:800;line-height:1}
.iv-no strong{font:700 11.5pt ui-monospace,monospace;color:#2867F6}
.iv-no small{font-size:8.5pt;color:#475569}
.iv-sum{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3mm}
.iv-sum>div{border:1px solid #e2e8f0;border-radius:3mm;padding:3mm 3.5mm}
.iv-sum small{font-size:8pt;color:#64748b;display:block}.iv-sum b{font-size:15pt;color:#080F3D}
.iv-sum .ok,.iv-calc .ok{color:#15803d}
.iv-due{display:flex;justify-content:space-between;align-items:center;gap:2mm}
.iv-due.due,.iv-due.part{background:#fef2f2;border-color:#fecaca!important}.iv-due.due b,.iv-due.part b{color:#b91c1c}
.iv-due.paid{background:#f0fdf4;border-color:#bbf7d0!important}.iv-due.paid b{color:#15803d}
.iv-stamp{font-style:normal;font-size:8pt;font-weight:800;letter-spacing:1px;border:2px solid;border-radius:2mm;padding:.6mm 2mm;transform:rotate(-6deg);white-space:nowrap}
.iv-stamp.paid{color:#15803d}.iv-stamp.part{color:#b45309;border-color:#f59e0b}.iv-stamp.due{color:#b91c1c}.iv-stamp.x{color:#64748b}
.iv-two{display:grid;grid-template-columns:1fr 1fr;gap:3mm}
.iv-box{background:#f8fafc;border-radius:3mm;padding:3.5mm 4mm;display:flex;flex-direction:column;gap:.6mm;min-width:0;overflow-wrap:anywhere}
.iv-box b{font-size:11pt}.iv-box span{font-size:9pt;color:#475569}
.iv-cap{font-size:7.8pt;color:#2867F6;font-weight:700;letter-spacing:1px}
.iv-url{font-size:7.5pt!important;color:#64748b!important}
.iv-table{border:1px solid #e2e8f0;border-radius:3mm;overflow:hidden}
.iv-tr{display:grid;grid-template-columns:2.4fr 1fr 1fr 1fr 1.2fr;gap:2mm;padding:3mm 3.5mm;align-items:center;font-size:9.5pt}
.iv-th{background:#080F3D;color:#fff;font-size:8.5pt;font-weight:600}
.iv-tr small{display:block;font-size:7.8pt;color:#64748b}
.iv-tr .r{text-align:right}.iv-tr .c{text-align:center}
.iv-fin{display:grid;grid-template-columns:1.3fr 1fr;gap:4mm;align-items:start}
.iv-left{display:flex;flex-direction:column;gap:2.5mm;min-width:0}
.iv-pays{border:1px solid #e2e8f0;border-radius:3mm}
.iv-pays>div{display:grid;grid-template-columns:auto 1fr auto;gap:2.5mm;padding:2.3mm 3mm;align-items:center;font-size:8.8pt;border-top:1px solid #eef2f7}
.iv-pays>div:first-child{border-top:0}.iv-pays span{color:#475569;overflow-wrap:anywhere}
.iv-m{font-style:normal;font-size:7.8pt;font-weight:700;border-radius:1.5mm;padding:.4mm 2mm;white-space:nowrap}
.iv-m.bk{color:#e2136e;background:#fdf2f8}.iv-m.ng{color:#c2410c;background:#fff7ed}.iv-m.rk{color:#86198f;background:#fdf4ff}.iv-m.bn{color:#1d4ed8;background:#eff6ff}.iv-m.cs{color:#334155;background:#f1f5f9}.iv-m.wl{color:#15803d;background:#f0fdf4}
.iv-none{margin:0;font-size:9pt;color:#64748b}
.iv-how{background:#eff6ff;border:1px solid #bfdbfe;border-radius:3mm;padding:3mm 3.5mm;display:flex;flex-direction:column;gap:.6mm;color:#1e40af;font-size:9pt}
.iv-how b{color:#1e3a8a}
.iv-calc{border:1px solid #e2e8f0;border-radius:3mm;padding:3mm 3.5mm;display:flex;flex-direction:column;gap:1.6mm;font-size:9.5pt}
.iv-calc>div{display:flex;justify-content:space-between;gap:2mm}.iv-calc>div span:first-child{color:#475569}
.iv-grand{border-top:2px solid #080F3D;margin-top:1mm;padding-top:2mm;align-items:center}
.iv-grand b:last-child{font-size:14pt}.iv-grand .bad{color:#b91c1c}
.iv-dd{font-size:8pt;color:#64748b}
.iv-note{border-top:1px dashed #cbd5e1;padding-top:3mm;font-size:8.8pt;color:#475569}.iv-note b{color:#0f172a}.iv-note p{margin:.5mm 0 0;line-height:1.7}
.iv-foot{margin-top:6mm;background:#080F3D;color:#cbd5e1;padding:5mm 12mm;display:flex;justify-content:space-between;align-items:center;gap:5mm;font-size:8.5pt}
.iv-foot>div{display:flex;flex-direction:column;gap:.4mm}.iv-foot b{color:#fff;font-size:10.5pt}.iv-foot .r{text-align:right}
@media(max-width:760px){.iv-paper{min-height:0}.iv-in{padding:6mm 5mm 0}.iv-head{flex-direction:column}.iv-no{text-align:left}.iv-sum{grid-template-columns:1fr 1fr}.iv-due{grid-column:1/-1}.iv-two,.iv-fin{grid-template-columns:1fr}.iv-tr{grid-template-columns:2fr 1fr 1fr;font-size:9pt}.iv-tr>:nth-child(3),.iv-tr>:nth-child(4){display:none}.iv-foot{padding:5mm}}
@media print{
  @page{size:A4 portrait;margin:0}
  html,body{width:210mm!important;margin:0!important;padding:0!important;background:#fff!important}
  .iv-app{background:#fff!important;margin:0!important;padding:0!important;min-height:0!important}
  .no-print,.sidebar,.topactions,.bottombar,.ntoasts{display:none!important}
  .iv-paper{width:210mm!important;max-width:none!important;height:296mm!important;min-height:0!important;border-radius:0!important;box-shadow:none!important;overflow:hidden!important;margin:0!important}
  .iv-in{padding:9mm 12mm 0!important}.iv-head{flex-direction:row!important}.iv-no{text-align:right!important}
  .iv-sum{grid-template-columns:repeat(3,minmax(0,1fr))!important}.iv-due{grid-column:auto!important}
  .iv-two{grid-template-columns:1fr 1fr!important}.iv-fin{grid-template-columns:1.3fr 1fr!important}
  .iv-tr{grid-template-columns:2.4fr 1fr 1fr 1fr 1.2fr!important}.iv-tr>*{display:block!important}
  .iv-foot{margin-top:auto!important}
  *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
  a{color:inherit!important;text-decoration:none!important}
}`;
