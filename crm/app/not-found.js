export default function NotFound() {
  return (
    <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 20, boxSizing: 'border-box' }}>
      <div className="card" style={{ maxWidth: 400, width: '100%', textAlign: 'center', padding: '32px 24px' }}>
        <h1 style={{ fontSize: '1.35rem' }}>এটি পাওয়া যায়নি</h1>
        <p className="muted" style={{ margin: '0 0 20px' }}>লিংকটি ভুল, অথবা তথ্যটি মুছে ফেলা হয়েছে।</p>
        <a href="/" className="btn block">হোমে যান</a>
      </div>
    </main>
  );
}
