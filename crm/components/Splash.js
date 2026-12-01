// Opening splash: animated "M" logo, then "MUFTI ABDUS SABUR" rising letter by letter.
// Server-rendered so it shows on the very first paint; shown once per browser session/app launch.
const NAME = 'MUFTI ABDUS SABUR';

export default function Splash() {
  let i = 0;
  return (
    <div id="mas-splash" aria-hidden="true">
      <div className="sp-inner">
        {/* Same picture as the phone's own launch screen (the maskable app icon), same size and place,
            so the phone's "m" simply comes alive here instead of a second "m" appearing. */}
        <svg className="sp-logo" viewBox="0 0 180 180">
          <defs>
            <clipPath id="sp-clip"><rect x="0" y="0" width="180" height="180" rx="42" /></clipPath>
            <linearGradient id="sp-shine-g" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset=".5" stopColor="#fff" stopOpacity=".38" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect className="sp-box" x="0" y="0" width="180" height="180" rx="42" />
          <g transform="translate(90 90) scale(.66) translate(-90 -90)">
            <g transform="translate(-7 0) scale(.82 1)">
              <path
                className="sp-m"
                                d="M45 119V53h24v9c8-9 18-13 31-13 14 0 24 5 30 15 9-10 21-15 36-15 25 0 39 15 39 42v28h-25V92c0-15-6-22-18-22-13 0-21 9-21 24v25h-25V92c0-15-6-22-18-22-13 0-21 9-21 24v25z"
              />
            </g>
            <rect className="sp-bar" x="42" y="133" width="96" height="10" rx="5" />
          </g>
          <g clipPath="url(#sp-clip)">
            <rect className="sp-shine" x="-120" y="-40" width="70" height="260" fill="url(#sp-shine-g)" transform="rotate(18 90 90)" />
          </g>
        </svg>
        <div className="sp-name">
          {NAME.split('').map((ch, k) =>
            ch === ' ' ? (
              <span key={k} className="sp-gap" />
            ) : (
              <span key={k} className="sp-ch" style={{ animationDelay: `${0.75 + 0.055 * i++}s` }}>
                {ch}
              </span>
            )
          )}
        </div>
      </div>
    </div>
  );
}

// Runs in <head> before paint: skip the splash if it was already shown this session.
// (The splash fades itself out with CSS, so it never gets stuck even without JS.)
export const splashScript =
  "try{if(sessionStorage.getItem('mas-splash'))document.documentElement.classList.add('splash-off');" +
  "else sessionStorage.setItem('mas-splash','1')}catch(e){}";
