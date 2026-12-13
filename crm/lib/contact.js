// ইমেইল ও মোবাইল নম্বর যাচাই — রেজিস্ট্রেশন, প্রোফাইল আর কাস্টমার তালিকায় একই নিয়ম

// অস্থায়ী / ভুয়া ইমেইলের ডোমেইন (temp mail)
const DISPOSABLE = new Set(`afronewz.com mailinator.com guerrillamail.com guerrillamail.net guerrillamail.org guerrillamailblock.com sharklasers.com grr.la
10minutemail.com 10minutemail.net 10minemail.com 20minutemail.com temp-mail.org temp-mail.io tempmail.com tempmail.net tempmail.dev tempmailo.com
tempmail.plus tempmailaddress.com tempr.email tmpmail.org tmpmail.net tmail.ws tmails.net yopmail.com yopmail.net yopmail.fr cool.fr.nf jetable.fr.nf
trashmail.com trashmail.net trashmail.de getnada.com nada.email dispostable.com maildrop.cc mohmal.com emailondeck.com fakeinbox.com throwawaymail.com
mintemail.com mailnesia.com spamgourmet.com moakt.com moakt.cc burnermail.io 1secmail.com 1secmail.net 1secmail.org emltmp.com mailpoof.com
mail.tm mail.gw linshiyouxiang.net fakemail.net fakemailgenerator.com emailfake.com email-fake.com generator.email inboxkitten.com mytemp.email
tempinbox.com spambox.us mailcatch.com mailsac.com dropmail.me minuteinbox.com vomoto.com laafd.com dcctb.com kzccv.com nesopf.com qiott.com
wuuvo.com xojxe.com zslsz.com vintomaster.com cumbeeclan.com rteet.com eluxeer.com btcmod.com tidissajiiu.com fexpost.com fexbox.org
mailto.plus rover.info chitthi.in fextemp.com any.pink merepost.com inboxbear.com mailbox.in.ua byom.de emailnax.com tempail.com tempemail.co`.split(/\s+/).filter(Boolean));

// সাধারণ বানান ভুল → সঠিক ডোমেইন
const TYPO = {
  'gamil.com': 'gmail.com', 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gmaill.com': 'gmail.com',
  'gmail.co': 'gmail.com', 'gmail.cm': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.om': 'gmail.com', 'gmail.comm': 'gmail.com',
  'gmil.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gimail.com': 'gmail.com', 'gmali.com': 'gmail.com', 'gemail.com': 'gmail.com', 'gmail.in': 'gmail.com',
  'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'yahoo.co': 'yahoo.com', 'yhoo.com': 'yahoo.com', 'yahoo.con': 'yahoo.com',
  'hotmial.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmail.co': 'hotmail.com', 'hotmal.com': 'hotmail.com',
  'outlok.com': 'outlook.com', 'outlook.co': 'outlook.com', 'outlook.con': 'outlook.com', 'iclod.com': 'icloud.com', 'icloud.co': 'icloud.com',
};

const EMAIL_RE = /^[a-z0-9._%+-]+@([a-z0-9-]+\.)+[a-z]{2,}$/i;

// ফেরত দেয়: null (ঠিক আছে) অথবা { kind: 'fake'|'typo'|'format', msg, fix }
export function emailProblem(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(e)) return { kind: 'format', msg: 'সঠিক ইমেইল ঠিকানা লিখুন।' };
  const dom = e.split('@')[1];
  if (TYPO[dom]) { const fix = e.replace(/@.*$/, '@' + TYPO[dom]); return { kind: 'typo', msg: `ইমেইলের বানান ভুল মনে হচ্ছে — আপনি কি ${fix} লিখতে চেয়েছেন?`, fix }; }
  const parts = dom.split('.');
  for (let i = 0; i < parts.length - 1; i++) if (DISPOSABLE.has(parts.slice(i).join('.'))) return { kind: 'fake', msg: 'অস্থায়ী (temp) ইমেইল দিয়ে অ্যাকাউন্ট খোলা যাবে না। আপনার আসল ইমেইল দিন (যেমন Gmail)।' };
  return null;
}

// বাংলাদেশি মোবাইল নম্বর → 01XXXXXXXXX (ভুল হলে null)
export function bdPhone(v) {
  let s = String(v || '').replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d)).replace(/[\s\-().]/g, '');
  if (s.startsWith('+')) s = s.slice(1);
  if (s.startsWith('880')) s = s.slice(2);
  else if (s.startsWith('88') && s.length === 13) s = s.slice(2);
  return /^01[3-9]\d{8}$/.test(s) ? s : null;
}

// কাস্টমারের যোগাযোগ তথ্যে সমস্যা (অ্যাডমিন তালিকার ⚠ চিহ্নের জন্য)
export function contactFlags(c) {
  const f = [];
  const ep = emailProblem(c?.email);
  if (ep) f.push(ep.kind === 'fake' ? 'ভুয়া ইমেইল' : ep.kind === 'typo' ? 'ইমেইলে বানান ভুল' : 'ভুল ইমেইল');
  if (!bdPhone(c?.phone) && !bdPhone(c?.whatsapp)) f.push(c?.phone || c?.whatsapp ? 'নম্বর সঠিক নয়' : 'নম্বর নেই');
  return f;
}
export const hasValidPhone = (c) => !!(bdPhone(c?.phone) || bdPhone(c?.whatsapp));
