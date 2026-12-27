import { createHash } from 'crypto';
import { readFileSync, readdirSync } from 'fs';

// CRM-এর কোডের ছাপ: শুধু CRM বদলালে বদলায় (একই repo-র মূল ওয়েবসাইট বদলালে নয়)
function appVersion() {
  const h = createHash('sha1');
  const walk = (p) => readdirSync(p, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))
    .forEach((e) => { const f = `${p}/${e.name}`; if (e.isDirectory()) walk(f); else { h.update(f); h.update(readFileSync(f)); } });
  ['app', 'components', 'lib', 'public'].forEach(walk);
  ['proxy.js', 'package-lock.json'].forEach((f) => h.update(readFileSync(f)));
  return h.digest('hex').slice(0, 12);
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: { NEXT_PUBLIC_APP_VERSION: appVersion() },
  async headers() {
    // self-hosted fonts never change under the same name: let phones keep them for a year
    return [{ source: '/fonts/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }];
  },
};
export default nextConfig;
