// সার্ভিস অনুযায়ী অর্ডার ফর্মের বাড়তি প্রশ্ন। উত্তরগুলো অর্ডার নোটের শুরুতে লাইন হিসেবে জমা হয়,
// তাই অ্যাডমিন অর্ডার, ইনভয়েস ও সার্চ — সব জায়গায় আলাদা কিছু না বদলেই দেখা যায়।

export const SVC = {
  promotion: 'page-promotion',
  adCampaign: 'ads-campaign-setup',
  sale: 'facebook-sale-campaign',
  pageSetup: 'professional-facebook-page-setup',
  pixel: 'meta-pixel-conversion-api-setup',
};

export const GOALS = {
  [SVC.adCampaign]: ['মেসেজ পাওয়া', 'ভিডিও ভিউজ', 'পোস্ট এনগেজমেন্ট', 'কল'],
  [SVC.sale]: ['সেল মেসেজ', 'ওয়েবসাইট অর্ডার'],
};
export const WEBSITE_ORDER = 'ওয়েবসাইট অর্ডার';

// প্রমোশন ক্যাম্পেইনে পোস্টের বদলে পেজের লিংক
export const linkKind = (serviceId) => (serviceId === SVC.promotion ? 'page' : 'post');

const L = { goal: 'উদ্দেশ্য', pixel: 'ওয়েবসাইটে পিক্সেল ও Conversion API', pageName: 'পেজের নাম', category: 'ক্যাটাগরি' };

// ফর্মের উত্তর যাচাই করে নোটের শুরুর লাইন বানায়: { err } বা { lines }
export function extraLines(serviceId, v) {
  const lines = [];
  const goals = GOALS[serviceId];
  if (goals) {
    if (!goals.includes(v.goal)) return { err: 'উদ্দেশ্য কি? — তালিকা থেকে বেছে নিন।' };
    lines.push(`${L.goal}: ${v.goal}`);
    if (serviceId === SVC.sale && v.goal === WEBSITE_ORDER) {
      if (v.pixel === 'no') return { err: 'আগে ওয়েবসাইটে পিক্সেল ও Conversion API সেটআপ করে নিন, অথবা আমাদের সাপোর্টে মেসেজ করুন।' };
      if (v.pixel !== 'yes') return { err: 'আপনার ওয়েবসাইটে পিক্সেল ও Conversion API সেটআপ করা আছে কিনা জানান।' };
      lines.push(`${L.pixel}: সেটআপ করা আছে`);
    }
  }
  if (serviceId === SVC.pageSetup) {
    const name = String(v.pageName || '').trim().slice(0, 120);
    const cat = String(v.category || '').trim().slice(0, 120);
    if (name) lines.push(`${L.pageName}: ${name}`);
    if (cat) lines.push(`${L.category}: ${cat}`);
  }
  return { lines };
}

export function composeNote(lines, note) {
  const n = String(note || '').trim();
  return [lines.join('\n'), n].filter(Boolean).join('\n\n') || null;
}

// "আবার অর্ডার"-এ পুরনো নোট থেকে উত্তর আলাদা করা, যাতে নোটে দুবার না আসে
export function splitNote(note) {
  const out = { goal: '', pixel: '', pageName: '', category: '', note: '' };
  const rest = [];
  String(note || '').split('\n').forEach((line) => {
    const m = line.match(/^(.+?):\s(.*)$/);
    if (m && m[1] === L.goal) out.goal = m[2];
    else if (m && m[1] === L.pixel) out.pixel = 'yes';
    else if (m && m[1] === L.pageName) out.pageName = m[2];
    else if (m && m[1] === L.category) out.category = m[2];
    else rest.push(line);
  });
  out.note = rest.join('\n').trim();
  return out;
}
