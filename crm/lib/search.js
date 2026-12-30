// খোঁজার মিল: ছোট-বড় হাতের অক্ষর, বাংলা/ইংরেজি সংখ্যা আর # এর পার্থক্য ধরা হয় না।
const BN = '০১২৩৪৫৬৭৮৯';
export const norm = (s) => String(s ?? '').toLowerCase().replace(/[০-৯]/g, (d) => BN.indexOf(d));
export const normQ = (s) => norm(s).trim().replace(/^#/, '').trim();
// no = অর্ডার/পেমেন্ট নম্বর (শুরু থেকে মেলে, যাতে লিখতে লিখতেই আসে), fields = বাকি ঘর (যেকোনো অংশ)
export const hit = (k, no, fields) => !k || (no != null && String(no).startsWith(k)) || fields.some((x) => norm(x).includes(k));
// হুবহু মেলা নম্বরটি সবার আগে, বাকিদের ক্রম একই
export const exactFirst = (list, k, key) => (k && list.some((x) => String(x[key]) === k) ? [...list.filter((x) => String(x[key]) === k), ...list.filter((x) => String(x[key]) !== k)] : list);
