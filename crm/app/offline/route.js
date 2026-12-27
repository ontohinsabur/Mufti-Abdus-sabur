// ইন্টারনেট না থাকলে sw.js যে পাতাটা দেখায়। public/-এর .html ফাইল Vercel-এ 404 দেয়, তাই route থেকে।
export const dynamic = 'force-static';

const HTML = `<!doctype html>
<html lang="bn" data-theme="dark">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0a0f1c">
<title>ইন্টারনেট সংযোগ নেই</title>
<script>try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t;if(t==='light')document.querySelector('meta[name=theme-color]').content='#f4f6fb'}catch(e){}</script>
<style>
@font-face{font-family:SolaimanLipi;src:url(/fonts/SolaimanLipi.woff2) format('woff2');font-display:swap}
:root{--bg:#f4f6fb;--card:#fff;--text:#0b1220;--muted:#5b6678;--line:#e3e8f0}
:root[data-theme=dark]{--bg:#0a0f1c;--card:#111a2e;--text:#e8edf6;--muted:#94a3b8;--line:#22304a;color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:20px;background:var(--bg);color:var(--text);font:16px/1.6 SolaimanLipi,'Noto Sans Bengali',system-ui,sans-serif}
main{width:100%;max-width:400px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:32px 24px;text-align:center}
svg{color:#1877f2}h1{font-size:1.35rem;line-height:1.3;margin:12px 0 8px}p{margin:0 0 20px;color:var(--muted)}
button{width:100%;border:0;border-radius:10px;padding:12px;background:#1877f2;color:#fff;font:inherit;font-weight:700;cursor:pointer}
small{display:block;margin-top:14px;color:var(--muted)}
</style>
</head>
<body>
<main>
<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l20 20M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-2-1.5M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 10.7 5M12 20h.01"/></svg>
<h1>ইন্টারনেট সংযোগ নেই</h1>
<p>মোবাইল ডাটা বা Wi-Fi চালু আছে কিনা দেখুন।</p>
<button type="button" onclick="location.reload()">আবার চেষ্টা করুন</button>
<small>সংযোগ ফিরলে পাতাটি নিজেই খুলবে।</small>
</main>
<script>
// সত্যিই সার্ভারে পৌঁছানো গেলে তবেই আবার খোলে
function check(){fetch('/sw.js',{method:'HEAD',cache:'no-store'}).then(function(r){if(r.ok)location.reload()}).catch(function(){})}
addEventListener('online',check);setInterval(check,5000);
</script>
</body>
</html>
`;

export function GET() {
  return new Response(HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
