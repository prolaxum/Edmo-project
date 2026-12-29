import { type CSSProperties, memo, useEffect, useState } from "react";
import { Snowflake } from "lucide-react";

const preference = "edmo.winter";

/** This preference is independent of light/dark mode and campaign records. */
export function WinterToggle() {
  const [enabled, setEnabled] = useState(true);
  useEffect(() => {
    try {
      setEnabled(localStorage.getItem(preference) !== "off");
    } catch {
      // A user can still switch off the theme without persistent storage.
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("winter", enabled);
    return () => document.documentElement.classList.remove("winter");
  }, [enabled]);

  function toggle() {
    setEnabled(!enabled);
    try {
      localStorage.setItem(preference, enabled ? "off" : "on");
    } catch {
      // Use the current tab's setting.
    }
  }

  return (
    <button
      type="button"
      className="snow-toggle"
      title={enabled ? "Turn off winter theme" : "Turn on winter theme"}
      aria-label="Winter theme"
      aria-pressed={enabled}
      onClick={toggle}
    >
      <Snowflake aria-hidden="true" />
      <span>Snow</span>
    </button>
  );
}

// Position both depths deterministically to keep server and browser markup identical.
// CSS animates transforms, so typing in the form never schedules animation work.
function Flurry({ near = false }: { near?: boolean }) {
  return (
    <div className={near ? "flurry near" : "flurry"}>
      {Array.from({ length: near ? 20 : 42 }, (_, i) => {
        const x = (i * 37 + (near ? 21 : 4)) % 103;
        const y = (i * 59 + i * i * 11 + (near ? 17 : 0)) % 101;
        const size = (near ? 3 : 1.5) + (i % 4) * 0.55;
        return (
          <i
            key={i}
            style={
              {
                left: x + "%",
                top: y + "%",
                width: size,
                height: size,
                opacity: 0.42 + (i % 6) * 0.1,
                "--phase": -y * 0.371 + "s",
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}

export const WinterBackdrop = memo(function WinterBackdrop() {
  return (
    <div className="winter-sky" aria-hidden="true">
      <Flurry />
      <Flurry near />
      <Snowflake className="crystal left" />
      <Snowflake className="crystal right" />
      <Snowflake className="crystal low" />
    </div>
  );
});

// The transparent foreground shares the campus illustration's 440 × 190 coordinates.
function Fir({
  x,
  y,
  scale,
  lit = false,
}: {
  x: number;
  y: number;
  scale: number;
  lit?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-3 -9h6V3h-6z" fill="#113049" />
      <path
        d="M0-94 -18-59 -11-61 -26-34 -16-37 -33-8Q0 1 33-8L16-37 26-34 11-61 18-59Z"
        fill="#105268"
      />
      <path d="M0-94 18-59 11-61 26-34 16-37 33-8Q17-3 0-3Z" fill="#0a3b55" />
      <path
        fill="#d7edff"
        d="M0-97 -17-64Q-8-63 -3-70 2-64 7-69L16-64ZM-11-60 -24-39Q-15-36 -9-45 -2-39 6-47 15-40 23-39L14-56Q1-44 -11-60M-18-34 -31-12Q-20-11 -13-19 -5-13 2-22 12-16 17-20L31-11 21-30Q2-22 -18-34"
      />
      {lit && (
        <>
          <path
            d="M0-109 2-103 8-103 3-99 5-93 0-97 -5-93 -3-99 -8-103 -2-103Z"
            fill="#ffe39a"
          />
          <g fill="#ffdc8a">
            {[-11, 1, 11, -19, -6, 8, 18, -25, -12, 2, 16, 26].map((cx, i) => (
              <circle
                key={i}
                cx={cx}
                cy={i < 3 ? -60 + cx / 5 : i < 7 ? -36 - cx / 6 : -12 + cx / 6}
                r="2.1"
              />
            ))}
          </g>
        </>
      )}
    </g>
  );
}

export const WinterCampus = memo(function WinterCampus() {
  return (
    <div className="winter-campus" aria-hidden="true">
      <svg viewBox="0 0 440 190" fill="none" focusable="false">
        <defs>
          <linearGradient id="dusk" x2="0" y2="1">
            <stop stopColor="#133764" />
            <stop offset="1" stopColor="#85bfd5" />
          </linearGradient>
          <radialGradient id="halo">
            <stop stopColor="#fff3c5" stopOpacity=".66" />
            <stop offset="1" stopColor="#f8fdff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path
          fill="url(#dusk)"
          d="M0 0H440V110L396 100 350 94 299 99 247 94 247 60Q245 42 225 35L220 27 215 35Q195 42 193 60V94L156 99 60 90 0 104Z"
        />
        <circle cx="331" cy="46" r="56" fill="url(#halo)" />
        <circle cx="331" cy="46" r="21" fill="#fff4d5" />
        <path d="M220 12v17" stroke="#deefff" strokeWidth="1.5" />
        <path d="M221 12l21 5-21 5z" fill="#ed625a" />
        <path
          d="M0 82Q46 60 114 94L191 95V110H0M249 95L332 94Q395 62 440 76V110H249Z"
          fill="#95c3d8"
        />
        <path
          d="M0 96Q63 67 121 106H0M440 96Q384 68 307 106H440Z"
          fill="#497b99"
        />
        <path
          d="M42 105L52 94H189L158 105ZM283 105L251 94H379L399 105Z"
          fill="#e6f5ff"
        />
        <path
          d="M144 106 220 78 296 106M194 57Q196 40 218 34Q236 35 244 49"
          stroke="#f0f9ff"
          strokeLinecap="round"
          strokeWidth="5"
        />
        <path d="M0 108H440V172H0Z" fill="#193555" opacity=".26" />
        {[78, 100, 122, 298, 320, 342].map((x) => (
          <g key={x} fill="#ffcf81">
            <path d={`M${x} 120h9v13h-9zm0 24h9v14h-9z`} />
            <path
              d={`M${x + 4.5} 120v13m0 11v14`}
              stroke="#995f38"
              strokeWidth=".8"
            />
          </g>
        ))}
        <path d="M212 165v-26a8 8 0 0 1 16 0v26" fill="#ffd694" />
        <path d="M220 132v33m-8-23h16" stroke="#8a523c" strokeWidth="2" />
        <circle cx="220" cy="99" r="7.2" stroke="#105a4e" strokeWidth="4.5" />
        <path d="M215 103l10 5v-5l-10 5Z" fill="#de403b" />
        <path
          fill="#d8eaff"
          d="M0 143Q55 160 138 154L172 172H270Q376 143 440 152V190H0"
        />
        <Fir x={2} y={158} scale={1.16} />
        <Fir x={437} y={162} scale={1.28} />
        <Fir x={61} y={171} scale={1.04} lit />
        <Fir x={383} y={168} scale={1.1} lit />
        <Fir x={112} y={174} scale={0.71} />
        <Fir x={338} y={174} scale={0.74} />
        <path
          d="M0 162Q43 152 115 172L201 175 177 190H0M440 163Q393 151 333 171L239 175 269 190H440"
          fill="#f5fbff"
        />
        <path d="M201 173h38l36 17H166Z" fill="#abc8e0" />
        <path d="M172 167h96m-104 5h112" stroke="#ebf7ff" strokeWidth="3" />
      </svg>
      <Flurry />
      <Flurry near />
    </div>
  );
});
