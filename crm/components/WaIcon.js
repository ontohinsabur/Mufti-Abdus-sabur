// WhatsApp-এর অফিশিয়াল আইকন (ব্যবহারকারীর দেওয়া ফাইল, অপরিবর্তিত)
export default function WaIcon({ size = 20, className = '' }) {
  return <img src="/wa-icon.png" alt="" aria-hidden="true" width={size} height={size} className={`wa-ic ${className}`} />;
}
