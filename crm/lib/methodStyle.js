// পেমেন্ট মাধ্যমের রঙিন চিহ্ন (লেখা দিয়ে, কোনো লোগো নয়)
import { METHOD } from '@/lib/methods';
export const MTONE = { bkash: 'mt-bkash', nagad: 'mt-nagad', rocket: 'mt-rocket', bank: 'mt-bank', cash: 'mt-cash', wallet: 'mt-wallet' };
export function MethodTile({ m, size = 46 }) {
  return <span className={`mtile ${MTONE[m] || 'mt-cash'}`} style={{ width: size, height: size, flex: `0 0 ${size}px` }}>{m === 'wallet' ? 'ব্যালেন্স' : METHOD[m] || m}</span>;
}
