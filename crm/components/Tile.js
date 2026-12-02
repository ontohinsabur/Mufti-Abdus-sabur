import Link from 'next/link';
import Icon from './Icon';

const n = (x) => (x || 0).toLocaleString('bn-BD');

// fx: the tile's own icon animation (plays once when the page opens, and again on hover / tap)
export default function Tile({ href, label, icon, tone, solid, count, fx = 'pop', i = 0 }) {
  return (
    <Link href={href} className={`tile t-${tone} fx-${fx}`} style={{ '--i': i }}>
      <span className="tile-shine" aria-hidden="true" />
      <span className={`tile-ic ${tone} ${solid ? 'solid' : ''}`}><span className="tile-ic-in"><Icon name={icon} size={26} /></span></span>
      <b>{label}</b>
      {count > 0 && <em className="tile-count">{n(count)}</em>}
    </Link>
  );
}
