import VerifiedBadge from './VerifiedBadge';
// হোমের সালাম ও তারিখ: কম্পিউটারে উপরের বারে (TopBar greet), ফোনে পাতার শুরুতে
export default function Greeting({ profile, note, top = false }) {
  const date = new Date().toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' });
  const customer = profile.role === 'customer';
  return (
    <div className={`dh-hi ${top ? 'top' : 'in'}`}>
      <p>{date}{note ? ` · ${note}` : ''}</p>
      <h1><span>আসসালামু আলাইকুম, {profile.full_name || (customer ? 'গ্রাহক' : 'অ্যাডমিন')}</span>{customer && <VerifiedBadge profile={profile} size={20} />}</h1>
    </div>
  );
}
