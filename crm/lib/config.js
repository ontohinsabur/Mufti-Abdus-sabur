// Publishable (public) values — safe to ship to the browser. Data is protected by RLS in Supabase.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://tydjaemprqysizvagypc.supabase.co';
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_EqDm0qlUeas19Wm5zSW8Iw_Q_WwVfb1';
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://crm.muftiabdussabur.com';
export const WHATSAPP = 'https://wa.me/message/XUBINW623WGLK1';
export const MAIN_SITE = 'https://muftiabdussabur.com';
// Android অ্যাপের (CRM + SMS) সর্বশেষ APK — GitHub Actions প্রতিবার নতুন করে বানায়
export const APP_APK_URL = 'https://github.com/ontohinsabur/mufti-abdus-sabur/releases/latest/download/MAS-CRM.apk';
