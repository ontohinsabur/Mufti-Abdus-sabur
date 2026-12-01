// Opening splash: animated "M" logo, then "MUFTI ABDUS SABUR" rising letter by letter.
// Server-rendered so it shows on the very first paint; shown once per browser session/app launch.
const NAME = 'MUFTI ABDUS SABUR';

export default function Splash() {
  let i = 0;
  return (
    <div id="mas-splash" aria-hidden="true">
      <div className="sp-inner">
        <svg className="sp-logo" viewBox="0 0 180 180" width="132" height="132">
          <rect className="sp-box" x="8" y="8" width="164" height="164" rx="30" />
          <g transform="translate(-7 0) scale(.82 1)">
            <path
              className="sp-m"
              pathLength="1"
              d="M45 119V53h24v9c8-9 18-13 31-13 14 0 24 5 30 15 9-10 21-15 36-15 25 0 39 15 39 42v28h-25V92c0-15-6-22-18-22-13 0-21 9-21 24v25h-25V92c0-15-6-22-18-22-13 0-21 9-21 24v25z"
            />
          </g>
          <rect className="sp-bar" x="42" y="133" width="96" height="10" rx="5" />
        </svg>
        <div className="sp-name">
          {NAME.split('').map((ch, k) =>
            ch === ' ' ? (
              <span key={k} className="sp-gap" />
            ) : (
              <span key={k} className="sp-ch" style={{ animationDelay: `${1.15 + 0.06 * i++}s` }}>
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
