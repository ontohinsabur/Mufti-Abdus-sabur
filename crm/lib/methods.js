// payment method names (plain module so server pages can read it; client modules can't share plain objects)
export const METHOD = { bkash: 'বিকাশ', nagad: 'নগদ', rocket: 'রকেট', bank: 'ব্যাংক', cash: 'ক্যাশ', wallet: 'ওয়ালেট' };
export const methodName = (m) => METHOD[m] || m || '—';
