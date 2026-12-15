import type { CSSProperties } from 'react';

/**
 * Cohesive dark-navy + cyan/blue 3D claymorphic vector illustrations for PULSEIQ landing & onboarding.
 * Pure inline SVG + lightweight CSS animations (zero realistic photos or external stock assets).
 */

export function HeroRetailSceneIllustration() {
  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-[#42D9E8]/20 bg-[#091024]/90 p-3 sm:p-4 shadow-2xl shadow-cyan-950/40">
      {/* Ambient cyan & blue backdrop glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -left-16 h-56 w-56 rounded-full bg-[#42D9E8]/15 blur-3xl animate-glow-pulse"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -right-12 h-60 w-60 rounded-full bg-[#3B82F6]/20 blur-3xl animate-glow-pulse"
      />

      <svg
        viewBox="0 0 680 410"
        className="relative z-10 w-full h-auto select-none"
        role="img"
        aria-label="3D cartoon illustration of retail store characters, stocked shelves, customer review bubbles, floating analytics charts, and an AI brain robot analyzing feedback"
      >
        <defs>
          <linearGradient id="hero-navy-card" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1B2A4E" />
            <stop offset="100%" stopColor="#0D1630" />
          </linearGradient>
          <linearGradient id="hero-cyan-blue" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#67E8F9" />
            <stop offset="50%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
          <linearGradient id="hero-blue-violet" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
          <linearGradient id="hero-shelf-wood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2C4273" />
            <stop offset="100%" stopColor="#172444" />
          </linearGradient>
          <linearGradient id="hero-robot-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="55%" stopColor="#BAE6FD" />
            <stop offset="100%" stopColor="#60A5FA" />
          </linearGradient>
          <linearGradient id="hero-robot-visor" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0A1936" />
            <stop offset="100%" stopColor="#112954" />
          </linearGradient>
          <radialGradient id="hero-brain-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.95" />
            <stop offset="65%" stopColor="#38BDF8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="hero-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
          <linearGradient id="hero-coral" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FB7185" />
            <stop offset="100%" stopColor="#E11D48" />
          </linearGradient>
          <linearGradient id="hero-mint" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6EE7B7" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
          <filter id="hero-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#020617" floodOpacity="0.55" />
          </filter>
          <filter id="hero-cyan-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="0" stdDeviation="7" floodColor="#42D9E8" floodOpacity="0.42" />
          </filter>
        </defs>

        {/* Subtle glowing floor stage & isometric grid */}
        <ellipse cx="340" cy="366" rx="305" ry="26" fill="#0F1C3A" stroke="#38BDF8" strokeOpacity="0.22" strokeWidth="1.5" />
        <ellipse cx="340" cy="366" rx="220" ry="14" fill="#1D4ED8" fillOpacity="0.14" />

        {/* Glowing animated data streams from store/bubbles into AI Robot Brain */}
        <path
          d="M 162 232 C 205 182, 232 145, 290 132"
          fill="none"
          stroke="#42D9E8"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="animate-beam-flow"
          opacity="0.8"
        />
        <path
          d="M 148 118 C 202 104, 240 108, 286 118"
          fill="none"
          stroke="#60A5FA"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="animate-beam-flow"
          opacity="0.75"
        />
        <path
          d="M 392 126 C 446 116, 472 110, 514 114"
          fill="none"
          stroke="#38BDF8"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="animate-beam-flow"
          opacity="0.85"
        />
        <path
          d="M 384 156 C 435 190, 466 230, 504 252"
          fill="none"
          stroke="#6366F1"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="animate-beam-flow"
          opacity="0.8"
        />

        {/* LEFT: 3D Cartoon Retail Storefront + Animated Store Shelves */}
        <g transform="translate(26, 174)" filter="url(#hero-shadow)">
          {/* Store Building Main Shell */}
          <rect x="0" y="34" width="204" height="148" rx="18" fill="url(#hero-navy-card)" stroke="#38BDF8" strokeOpacity="0.32" strokeWidth="1.5" />
          {/* 3D Side depth */}
          <path d="M 192 40 L 210 52 L 210 172 Q 210 182 198 182 L 192 182 Z" fill="#0B132B" opacity="0.8" />

          {/* Storefront Striped 3D Awning */}
          <path d="M -8 38 L 12 8 L 196 8 L 214 38 Z" fill="url(#hero-cyan-blue)" />
          <path d="M 22 8 L 12 38 L 36 38 L 44 8 Z" fill="#E0F2FE" opacity="0.85" />
          <path d="M 74 8 L 66 38 L 90 38 L 96 8 Z" fill="#E0F2FE" opacity="0.85" />
          <path d="M 124 8 L 118 38 L 142 38 L 146 8 Z" fill="#E0F2FE" opacity="0.85" />
          <path d="M 172 8 L 168 38 L 192 38 L 194 8 Z" fill="#E0F2FE" opacity="0.85" />
          {/* Scalloped awning edge */}
          <g fill="#38BDF8">
            <circle cx="4" cy="39" r="10" />
            <circle cx="28" cy="39" r="10" fill="#E0F2FE" />
            <circle cx="52" cy="39" r="10" />
            <circle cx="76" cy="39" r="10" fill="#E0F2FE" />
            <circle cx="100" cy="39" r="10" />
            <circle cx="124" cy="39" r="10" fill="#E0F2FE" />
            <circle cx="148" cy="39" r="10" />
            <circle cx="172" cy="39" r="10" fill="#E0F2FE" />
            <circle cx="196" cy="39" r="10" />
          </g>

          {/* Store Sign Pill */}
          <rect x="44" y="-12" width="116" height="22" rx="11" fill="#0B132B" stroke="#42D9E8" strokeWidth="1.5" />
          <circle cx="59" cy="-1" r="4" fill="#34D399" className="animate-glow-pulse" />
          <text x="108" y="3" textAnchor="middle" fill="#E0F2FE" fontSize="9.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
            FRESH STORE #04
          </text>

          {/* Large Glass Shop Window showing Animated 3D Shelves & Products */}
          <rect x="14" y="58" width="122" height="106" rx="12" fill="#091229" stroke="#60A5FA" strokeOpacity="0.35" strokeWidth="1.2" />
          {/* Glass glare */}
          <path d="M 22 64 L 54 64 L 30 156 L 18 156 Z" fill="#FFFFFF" opacity="0.06" />

          {/* Shelf 1 */}
          <rect x="22" y="96" width="106" height="6" rx="3" fill="url(#hero-shelf-wood)" />
          {/* Cute 3D Milk & Chilled Cartons */}
          <g className="animate-float-slow">
            <rect x="30" y="72" width="16" height="24" rx="4" fill="url(#hero-cyan-blue)" />
            <rect x="33" y="67" width="10" height="6" rx="2" fill="#E0F2FE" />
            <rect x="52" y="75" width="16" height="21" rx="4" fill="url(#hero-blue-violet)" />
            <rect x="55" y="70" width="10" height="5" rx="2" fill="#DBEAFE" />
          </g>
          {/* Cute 3D Green Grocery Boxes */}
          <g className="animate-float-delayed">
            <rect x="76" y="76" width="20" height="20" rx="5" fill="url(#hero-mint)" />
            <circle cx="86" cy="86" r="4" fill="#ECFDF5" opacity="0.8" />
            <rect x="102" y="74" width="18" height="22" rx="4" fill="url(#hero-gold)" />
          </g>

          {/* Shelf 2 */}
          <rect x="22" y="142" width="106" height="6" rx="3" fill="url(#hero-shelf-wood)" />
          {/* Produce crates & bottles */}
          <rect x="28" y="122" width="34" height="20" rx="5" fill="#1E3A8A" stroke="#60A5FA" strokeWidth="1" />
          <circle cx="37" cy="122" r="5" fill="#FB7185" />
          <circle cx="46" cy="121" r="5.5" fill="#34D399" />
          <circle cx="54" cy="122" r="5" fill="#FBBF24" />
          <rect x="70" y="114" width="14" height="28" rx="5" fill="url(#hero-cyan-blue)" />
          <rect x="90" y="118" width="14" height="24" rx="5" fill="url(#hero-coral)" />
          <rect x="109" y="116" width="14" height="26" rx="5" fill="url(#hero-blue-violet)" />

          {/* Store Door & Smart Scanner Light */}
          <rect x="146" y="74" width="44" height="106" rx="10" fill="#101E3F" stroke="#42D9E8" strokeOpacity="0.4" strokeWidth="1.2" />
          <rect x="153" y="83" width="30" height="52" rx="6" fill="#0B132B" />
          <circle cx="154" cy="144" r="3" fill="#42D9E8" />
        </g>

        {/* CUTE 3D CARTOON SHOPKEEPER CHARACTER (Front-Left of Store) */}
        <g transform="translate(178, 250)">
          <g filter="url(#hero-shadow)" className="animate-float-slow">
          {/* Soft floor shadow */}
          <ellipse cx="26" cy="106" rx="22" ry="6" fill="#020617" opacity="0.55" />
          {/* Rounded 3D Body / Cyan Apron */}
          <rect x="10" y="44" width="32" height="44" rx="15" fill="url(#hero-blue-violet)" />
          <rect x="14" y="52" width="24" height="32" rx="9" fill="url(#hero-cyan-blue)" />
          {/* Cute pill legs */}
          <rect x="16" y="84" width="8" height="16" rx="4" fill="#1E3A8A" />
          <rect x="28" y="84" width="8" height="16" rx="4" fill="#1E3A8A" />
          {/* Cute rounded head & visor cap */}
          <circle cx="26" cy="24" r="18" fill="#FDE6D8" />
          <path d="M 8 20 Q 12 4 28 4 Q 44 4 44 19 Z" fill="#2563EB" />
          <rect x="22" y="14" width="24" height="6" rx="3" fill="#42D9E8" />
          {/* Expressive cartoon eyes & smile */}
          <circle cx="21" cy="24" r="2.3" fill="#0F172A" />
          <circle cx="31" cy="24" r="2.3" fill="#0F172A" />
          <path d="M 22 30 Q 26 33 30 30" fill="none" stroke="#9A3412" strokeWidth="1.8" strokeLinecap="round" />
          {/* Glowing handheld store tablet */}
          <rect x="34" y="50" width="18" height="24" rx="4" fill="#0F172A" stroke="#42D9E8" strokeWidth="1.5" />
          <rect x="37" y="54" width="12" height="14" rx="2" fill="#42D9E8" fillOpacity="0.3" />
          <circle cx="43" cy="61" r="2.5" fill="#42D9E8" />
          </g>
        </g>

        {/* CUTE 3D CARTOON SHOPPER CHARACTER (With Shopping Bag & Review Star) */}
        <g transform="translate(242, 266)">
          <g filter="url(#hero-shadow)" className="animate-float-delayed">
          <ellipse cx="22" cy="92" rx="18" ry="5" fill="#020617" opacity="0.5" />
          <rect x="9" y="38" width="26" height="38" rx="13" fill="url(#hero-mint)" />
          <rect x="13" y="72" width="7" height="14" rx="3.5" fill="#0F172A" />
          <rect x="24" y="72" width="7" height="14" rx="3.5" fill="#0F172A" />
          <circle cx="22" cy="21" r="15" fill="#FCD9BD" />
          <path d="M 7 20 Q 10 3 24 4 Q 36 5 37 18 Q 28 11 16 14 Z" fill="#1E293B" />
          <circle cx="18" cy="21" r="2" fill="#0F172A" />
          <circle cx="26" cy="21" r="2" fill="#0F172A" />
          <path d="M 19 26 Q 22 29 25 26" fill="none" stroke="#9A3412" strokeWidth="1.6" strokeLinecap="round" />
          {/* 3D Shopping Bag */}
          <rect x="-6" y="52" width="16" height="18" rx="4" fill="url(#hero-gold)" />
          <path d="M -2 52 Q 2 45 6 52" fill="none" stroke="#FDE68A" strokeWidth="2" />
          </g>
        </g>

        {/* CENTER-TOP: ANIMATED 3D AI ROBOT / BRAIN ANALYZING FEEDBACK */}
        <g transform="translate(264, 52)">
          <g filter="url(#hero-shadow)" className="animate-float-medium">
          {/* Hologram AI ring underneath robot */}
          <ellipse cx="76" cy="180" rx="54" ry="12" fill="none" stroke="#42D9E8" strokeWidth="2" strokeDasharray="6 4" opacity="0.7" />
          <ellipse cx="76" cy="180" rx="36" ry="7" fill="#42D9E8" fillOpacity="0.22" className="animate-glow-pulse" />

          {/* Glowing neural brain dome on top */}
          <circle cx="76" cy="34" r="30" fill="url(#hero-brain-glow)" className="animate-glow-pulse" />
          <path
            d="M 52 44 C 50 22, 66 12, 76 14 C 86 12, 102 22, 100 44 Z"
            fill="#0D1E42"
            stroke="#67E8F9"
            strokeWidth="1.8"
          />
          {/* Animated AI Brain neural folds */}
          <path
            d="M 62 34 C 62 24, 72 22, 74 28 C 76 20, 88 22, 88 34 C 88 39, 82 40, 76 38 C 70 40, 62 39, 62 34 Z"
            fill="none"
            stroke="#42D9E8"
            strokeWidth="2.2"
            strokeLinecap="round"
            filter="url(#hero-cyan-shadow)"
          />
          <circle cx="69" cy="30" r="2.2" fill="#E0F2FE" />
          <circle cx="83" cy="30" r="2.2" fill="#E0F2FE" />
          <circle cx="76" cy="24" r="2.2" fill="#67E8F9" />

          {/* Robot 3D Glossy Head */}
          <rect x="34" y="42" width="84" height="58" rx="24" fill="url(#hero-robot-body)" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.5" />
          {/* Ear headphones / antenna pods */}
          <rect x="24" y="58" width="12" height="24" rx="6" fill="url(#hero-cyan-blue)" />
          <rect x="116" y="58" width="12" height="24" rx="6" fill="url(#hero-cyan-blue)" />

          {/* Dark glass AI visor with cute blinking cyan eyes */}
          <rect x="44" y="52" width="64" height="36" rx="14" fill="url(#hero-robot-visor)" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1.2" />
          <g className="animate-robot-blink">
            <rect x="57" y="63" width="11" height="13" rx="5.5" fill="#42D9E8" filter="url(#hero-cyan-shadow)" />
            <rect x="84" y="63" width="11" height="13" rx="5.5" fill="#42D9E8" filter="url(#hero-cyan-shadow)" />
          </g>
          {/* Cute smile curve */}
          <path d="M 70 79 Q 76 83 82 79" fill="none" stroke="#67E8F9" strokeWidth="2" strokeLinecap="round" />

          {/* Robot 3D Torso & Glowing Core */}
          <rect x="48" y="104" width="56" height="52" rx="18" fill="url(#hero-robot-body)" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.2" />
          <rect x="61" y="116" width="30" height="24" rx="8" fill="#0B1633" stroke="#38BDF8" strokeWidth="1.2" />
          <path d="M 67 128 L 72 128 L 75 121 L 79 135 L 82 128 L 86 128" fill="none" stroke="#42D9E8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Floating robot arms */}
          <rect x="28" y="110" width="15" height="34" rx="7.5" fill="url(#hero-cyan-blue)" transform="rotate(14 35 127)" />
          <rect x="109" y="110" width="15" height="34" rx="7.5" fill="url(#hero-cyan-blue)" transform="rotate(-14 116 127)" />
          </g>
        </g>

        {/* TOP-LEFT FLOATING CARTOON CUSTOMER FEEDBACK BUBBLES & 5-STAR REVIEWS */}
        <g transform="translate(26, 36)">
          <g filter="url(#hero-shadow)" className="animate-float-slow">
          <rect x="0" y="0" width="152" height="72" rx="16" fill="url(#hero-navy-card)" stroke="#42D9E8" strokeOpacity="0.45" strokeWidth="1.4" />
          <path d="M 28 72 L 22 86 L 44 72 Z" fill="#0E1731" stroke="#42D9E8" strokeOpacity="0.35" strokeWidth="1.2" />
          {/* Cartoon Star Rating Row */}
          <g fill="#FBBF24" transform="translate(14, 14)">
            <polygon points="6,0 7.8,4 12,4.4 8.8,7.2 9.8,11.4 6,9.2 2.2,11.4 3.2,7.2 0,4.4 4.2,4" />
            <polygon points="21,0 22.8,4 27,4.4 23.8,7.2 24.8,11.4 21,9.2 17.2,11.4 18.2,7.2 15,4.4 19.2,4" />
            <polygon points="36,0 37.8,4 42,4.4 38.8,7.2 39.8,11.4 36,9.2 32.2,11.4 33.2,7.2 30,4.4 34.2,4" />
            <polygon points="51,0 52.8,4 57,4.4 53.8,7.2 54.8,11.4 51,9.2 47.2,11.4 48.2,7.2 45,4.4 49.2,4" />
            <polygon points="66,0 67.8,4 72,4.4 68.8,7.2 69.8,11.4 66,9.2 62.2,11.4 63.2,7.2 60,4.4 64.2,4" fill="#334155" />
          </g>
          <rect x="96" y="13" width="44" height="16" rx="8" fill="#42D9E8" fillOpacity="0.16" />
          <text x="118" y="24" textAnchor="middle" fill="#67E8F9" fontSize="8" fontWeight="700">
            REVIEW
          </text>
          <rect x="14" y="36" width="118" height="7" rx="3.5" fill="#94A3B8" fillOpacity="0.45" />
          <rect x="14" y="49" width="84" height="7" rx="3.5" fill="#38BDF8" fillOpacity="0.45" />
          </g>
        </g>

        {/* Secondary tiny cartoon speech bubble */}
        <g transform="translate(154, 114)">
          <g filter="url(#hero-shadow)" className="animate-float-delayed">
            <rect x="0" y="0" width="92" height="34" rx="12" fill="url(#hero-cyan-blue)" />
            <text x="46" y="21" textAnchor="middle" fill="#071127" fontSize="9.5" fontWeight="800">
              EN · HI · TA
            </text>
          </g>
        </g>

        {/* TOP-RIGHT: FLOATING GLOWING ALERT NOTIFICATION CARD */}
        <g transform="translate(476, 40)">
          <g filter="url(#hero-shadow)" className="animate-slide-card">
          <rect x="0" y="0" width="176" height="84" rx="16" fill="url(#hero-navy-card)" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1.4" />
          {/* Bell & Status Pill */}
          <circle cx="24" cy="25" r="12" fill="#FB7185" fillOpacity="0.18" />
          <circle cx="24" cy="25" r="5" fill="#FB7185" className="animate-glow-pulse" />
          <text x="44" y="23" fill="#FFFFFF" fontSize="10" fontWeight="700">
            Rising Store Alert
          </text>
          <text x="44" y="36" fill="#67E8F9" fontSize="8.5" fontWeight="600">
            Freezer Bay #2 · +240%
          </text>
          <rect x="16" y="48" width="144" height="22" rx="8" fill="#0B132B" stroke="#42D9E8" strokeOpacity="0.3" />
          <circle cx="28" cy="59" r="3.5" fill="#34D399" />
          <text x="38" y="62" fill="#E2E8F0" fontSize="8.5" fontWeight="600">
            Routed → Store Ops
          </text>
          </g>
        </g>

        {/* BOTTOM-RIGHT: FLOATING 3D ANALYTICS CHART CARD */}
        <g transform="translate(454, 198)">
          <g filter="url(#hero-shadow)" className="animate-float-slow">
          <rect x="0" y="0" width="198" height="140" rx="18" fill="url(#hero-navy-card)" stroke="#60A5FA" strokeOpacity="0.4" strokeWidth="1.5" />
          <text x="18" y="24" fill="#E0F2FE" fontSize="10.5" fontWeight="700">
            Live Store Pulse
          </text>
          <rect x="134" y="13" width="48" height="17" rx="8.5" fill="#10B981" fillOpacity="0.2" />
          <text x="158" y="24.5" textAnchor="middle" fill="#6EE7B7" fontSize="8.5" fontWeight="700">
            94% AI
          </text>

          {/* Animated Glowing Bar Chart */}
          <g transform="translate(18, 42)">
            <line x1="0" y1="68" x2="162" y2="68" stroke="#334155" strokeWidth="1" />
            <rect x="8" y="34" width="18" height="34" rx="5" fill="url(#hero-blue-violet)" className="animate-bar-dance" />
            <rect x="36" y="20" width="18" height="48" rx="5" fill="url(#hero-cyan-blue)" className="animate-bar-dance" style={{ animationDelay: '0.25s' } as CSSProperties} />
            <rect x="64" y="28" width="18" height="40" rx="5" fill="url(#hero-blue-violet)" className="animate-bar-dance" style={{ animationDelay: '0.5s' } as CSSProperties} />
            <rect x="92" y="8" width="18" height="60" rx="5" fill="url(#hero-cyan-blue)" className="animate-bar-dance" style={{ animationDelay: '0.75s' } as CSSProperties} />
            <rect x="120" y="16" width="18" height="52" rx="5" fill="url(#hero-mint)" className="animate-bar-dance" style={{ animationDelay: '1s' } as CSSProperties} />
            <rect x="148" y="24" width="14" height="44" rx="5" fill="url(#hero-cyan-blue)" className="animate-bar-dance" style={{ animationDelay: '1.2s' } as CSSProperties} />
            {/* Smooth floating trend line */}
            <path d="M 16 32 L 45 18 L 73 25 L 101 6 L 129 12 L 155 18" fill="none" stroke="#E0F2FE" strokeWidth="2" strokeLinecap="round" />
            <circle cx="101" cy="6" r="3.5" fill="#42D9E8" />
          </g>

          <rect x="18" y="118" width="162" height="10" rx="5" fill="#0B132B" />
          <rect x="18" y="118" width="114" height="10" rx="5" fill="url(#hero-cyan-blue)" />
          </g>
        </g>

        {/* Glowing Ambient Data Nodes */}
        <circle cx="242" cy="186" r="4.5" fill="#42D9E8" className="animate-glow-pulse" />
        <circle cx="430" cy="84" r="4" fill="#60A5FA" className="animate-glow-pulse" />
        <circle cx="432" cy="240" r="5" fill="#38BDF8" className="animate-glow-pulse" />
      </svg>
    </div>
  );
}

export function StepCollectChatterIllustration() {
  return (
    <svg viewBox="0 0 280 170" className="w-full h-40 select-none" aria-hidden="true">
      <defs>
        <linearGradient id="s1-cyan" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id="s1-card" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1B2A4E" />
          <stop offset="100%" stopColor="#0E1731" />
        </linearGradient>
      </defs>
      {/* Mini 3D Store Counter */}
      <g transform="translate(82, 74)">
        <rect x="0" y="18" width="116" height="62" rx="14" fill="url(#s1-card)" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1.4" />
        <path d="M -6 22 L 8 0 L 108 0 L 122 22 Z" fill="url(#s1-cyan)" />
        <rect x="18" y="34" width="80" height="34" rx="8" fill="#091229" />
        <rect x="26" y="42" width="12" height="18" rx="3" fill="#42D9E8" />
        <rect x="44" y="45" width="12" height="15" rx="3" fill="#60A5FA" />
        <rect x="62" y="40" width="12" height="20" rx="3" fill="#34D399" />
        <rect x="80" y="44" width="12" height="16" rx="3" fill="#FBBF24" />
      </g>
      {/* Floating Feedback Bubbles */}
      <g transform="translate(22, 18)">
        <g className="animate-float-slow">
          <rect x="0" y="0" width="96" height="40" rx="12" fill="url(#s1-card)" stroke="#42D9E8" strokeOpacity="0.5" strokeWidth="1.3" />
          <text x="14" y="18" fill="#FBBF24" fontSize="10" fontWeight="700">★★★★★</text>
          <rect x="14" y="25" width="64" height="5" rx="2.5" fill="#94A3B8" fillOpacity="0.6" />
        </g>
      </g>
      <g transform="translate(162, 14)">
        <g className="animate-float-delayed">
          <rect x="0" y="0" width="98" height="40" rx="12" fill="url(#s1-cyan)" />
          <text x="49" y="18" textAnchor="middle" fill="#071127" fontSize="9.5" fontWeight="800">STAFF NOTE</text>
          <rect x="18" y="25" width="62" height="5" rx="2.5" fill="#071127" fillOpacity="0.35" />
        </g>
      </g>
      <circle cx="140" cy="64" r="3" fill="#42D9E8" className="animate-glow-pulse" />
    </svg>
  );
}

export function StepAIBrainIllustration() {
  return (
    <svg viewBox="0 0 280 170" className="w-full h-40 select-none" aria-hidden="true">
      <defs>
        <linearGradient id="s2-bot" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#60A5FA" />
        </linearGradient>
        <linearGradient id="s2-cyan" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      {/* Glowing brain aura */}
      <circle cx="140" cy="84" r="56" fill="#38BDF8" fillOpacity="0.12" className="animate-glow-pulse" />
      <circle cx="140" cy="84" r="42" fill="none" stroke="#42D9E8" strokeOpacity="0.35" strokeDasharray="5 5" className="animate-beam-flow" />

      {/* Cute 3D AI Robot Head */}
      <g transform="translate(94, 34)">
        <g className="animate-float-medium">
          {/* Brain dome */}
          <path d="M 28 22 C 28 4, 64 4, 64 22 Z" fill="#0D1E42" stroke="#67E8F9" strokeWidth="1.6" />
          <path d="M 36 16 C 39 10, 46 11, 46 16 C 48 10, 56 10, 56 16" fill="none" stroke="#42D9E8" strokeWidth="2" strokeLinecap="round" />
          {/* Head */}
          <rect x="8" y="22" width="76" height="54" rx="22" fill="url(#s2-bot)" />
          <rect x="0" y="38" width="10" height="22" rx="5" fill="url(#s2-cyan)" />
          <rect x="82" y="38" width="10" height="22" rx="5" fill="url(#s2-cyan)" />
          <rect x="18" y="32" width="56" height="34" rx="13" fill="#0B1633" stroke="#38BDF8" strokeOpacity="0.5" />
          <g className="animate-robot-blink">
            <rect x="30" y="42" width="9" height="12" rx="4.5" fill="#42D9E8" />
            <rect x="53" y="42" width="9" height="12" rx="4.5" fill="#42D9E8" />
          </g>
          {/* Neck & Tag */}
          <rect x="24" y="82" width="44" height="24" rx="10" fill="#0E1731" stroke="#42D9E8" strokeOpacity="0.5" />
          <text x="46" y="97" textAnchor="middle" fill="#67E8F9" fontSize="9.5" fontWeight="700">AI BRAIN</text>
        </g>
      </g>

      {/* Orbiting Language & Priority Pills */}
      <g transform="translate(18, 42)">
        <g className="animate-float-slow">
          <rect x="0" y="0" width="64" height="24" rx="12" fill="#162447" stroke="#38BDF8" strokeOpacity="0.45" />
          <text x="32" y="15.5" textAnchor="middle" fill="#E0F2FE" fontSize="8.5" fontWeight="700">Hinglish</text>
        </g>
      </g>
      <g transform="translate(198, 96)">
        <g className="animate-float-delayed">
          <rect x="0" y="0" width="66" height="24" rx="12" fill="#FB7185" fillOpacity="0.2" stroke="#FB7185" strokeOpacity="0.6" />
          <text x="33" y="15.5" textAnchor="middle" fill="#FDA4AF" fontSize="8.5" fontWeight="700">Urgent</text>
        </g>
      </g>
    </svg>
  );
}

export function StepStoreShelvesAlertIllustration() {
  return (
    <svg viewBox="0 0 280 170" className="w-full h-40 select-none" aria-hidden="true">
      <defs>
        <linearGradient id="s3-card" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1B2A4E" />
          <stop offset="100%" stopColor="#0E1731" />
        </linearGradient>
        <linearGradient id="s3-cyan" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      {/* 3D Refrigerated Shelf Unit */}
      <g transform="translate(26, 26)">
        <rect x="0" y="0" width="128" height="122" rx="16" fill="url(#s3-card)" stroke="#38BDF8" strokeOpacity="0.4" strokeWidth="1.4" />
        <rect x="12" y="14" width="104" height="94" rx="10" fill="#081126" />
        {/* Shelf Bars */}
        <rect x="18" y="54" width="92" height="5" rx="2.5" fill="#2C4273" />
        <rect x="18" y="96" width="92" height="5" rx="2.5" fill="#2C4273" />
        {/* 3D Animated Shelf Items */}
        <g className="animate-float-slow">
          <rect x="26" y="30" width="16" height="24" rx="4" fill="url(#s3-cyan)" />
          <rect x="48" y="33" width="16" height="21" rx="4" fill="#60A5FA" />
          <rect x="70" y="28" width="16" height="26" rx="4" fill="#FB7185" />
          <rect x="92" y="34" width="16" height="20" rx="4" fill="#34D399" />
        </g>
        <rect x="26" y="70" width="22" height="26" rx="5" fill="#38BDF8" fillOpacity="0.85" />
        <rect x="54" y="74" width="22" height="22" rx="5" fill="#FBBF24" />
        <rect x="82" y="72" width="22" height="24" rx="5" fill="#6366F1" />
      </g>

      {/* Floating Glowing Notification Card */}
      <g transform="translate(122, 42)">
        <g className="animate-slide-card">
          <rect x="0" y="0" width="136" height="78" rx="14" fill="#101D3D" stroke="#42D9E8" strokeWidth="1.4" />
          <circle cx="20" cy="24" r="6" fill="#FB7185" className="animate-glow-pulse" />
          <text x="32" y="27" fill="#FFFFFF" fontSize="9.5" fontWeight="700">Spike Detected</text>
          <text x="16" y="45" fill="#67E8F9" fontSize="9" fontWeight="600">Store #12 · Chiller</text>
          <rect x="16" y="54" width="104" height="12" rx="6" fill="#42D9E8" fillOpacity="0.18" />
          <rect x="16" y="54" width="76" height="12" rx="6" fill="url(#s3-cyan)" />
        </g>
      </g>
    </svg>
  );
}

export function StepFloatingActionChartIllustration() {
  return (
    <svg viewBox="0 0 280 170" className="w-full h-40 select-none" aria-hidden="true">
      <defs>
        <linearGradient id="s4-card" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1B2A4E" />
          <stop offset="100%" stopColor="#0E1731" />
        </linearGradient>
        <linearGradient id="s4-cyan" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      {/* Floating Analytics Window */}
      <g transform="translate(26, 20)">
        <g className="animate-float-slow">
          <rect x="0" y="0" width="192" height="114" rx="16" fill="url(#s4-card)" stroke="#60A5FA" strokeOpacity="0.4" strokeWidth="1.4" />
          <circle cx="18" cy="16" r="3" fill="#FB7185" />
          <circle cx="28" cy="16" r="3" fill="#FBBF24" />
          <circle cx="38" cy="16" r="3" fill="#34D399" />
          <rect x="18" y="34" width="22" height="58" rx="6" fill="#3B82F6" className="animate-bar-dance" />
          <rect x="48" y="46" width="22" height="46" rx="6" fill="url(#s4-cyan)" className="animate-bar-dance" style={{ animationDelay: '0.2s' } as CSSProperties} />
          <rect x="78" y="28" width="22" height="64" rx="6" fill="#6366F1" className="animate-bar-dance" style={{ animationDelay: '0.4s' } as CSSProperties} />
          <rect x="108" y="38" width="22" height="54" rx="6" fill="url(#s4-cyan)" className="animate-bar-dance" style={{ animationDelay: '0.6s' } as CSSProperties} />
          <rect x="138" y="22" width="22" height="70" rx="6" fill="#34D399" className="animate-bar-dance" style={{ animationDelay: '0.8s' } as CSSProperties} />
        </g>
      </g>

      {/* Floating Action Check Card */}
      <g transform="translate(132, 92)">
        <g className="animate-float-delayed">
          <rect x="0" y="0" width="126" height="54" rx="13" fill="#0B1633" stroke="#34D399" strokeOpacity="0.65" strokeWidth="1.4" />
          <circle cx="24" cy="27" r="11" fill="#34D399" />
          <path d="M 19 27 L 23 31 L 30 23" fill="none" stroke="#06281E" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <text x="42" y="24" fill="#FFFFFF" fontSize="9.5" fontWeight="700">Task Assigned</text>
          <text x="42" y="38" fill="#6EE7B7" fontSize="8.5" fontWeight="600">Store Ops · Ready</text>
        </g>
      </g>
    </svg>
  );
}
