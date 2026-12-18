import type { CSSProperties } from 'react';

/**
 * Cohesive dark-olive + warm-cream 3D futuristic illustrations for PULSEIQ landing & onboarding.
 * Pure inline SVG + subtle 3D perspective CSS animations (zero external assets).
 */

export function HeroRetailSceneIllustration() {
  return (
    <div className="scene-3d-stage relative w-full overflow-hidden rounded-2xl border border-[#9CA764]/35 bg-[#20251C]/95 p-3 sm:p-4 shadow-2xl shadow-black/50">
      {/* Ambient olive & warm-cream backdrop glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -left-16 h-56 w-56 rounded-full bg-[#9CA764]/20 blur-3xl animate-glow-pulse"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -right-12 h-60 w-60 rounded-full bg-[#F1E8C7]/12 blur-3xl animate-glow-pulse"
      />

      <div className="card-3d-tilt">
        <svg
          viewBox="0 0 680 410"
          className="relative z-10 w-full h-auto select-none"
          role="img"
          aria-label="3D futuristic illustration of retail store shelves, customer review signals, floating analytics charts, and an olive-and-cream AI intelligence core analyzing feedback"
        >
          <defs>
            <linearGradient id="hero-olive-card" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#343D25" />
              <stop offset="100%" stopColor="#20251C" />
            </linearGradient>
            <linearGradient id="hero-olive-cream" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F1E8C7" />
              <stop offset="50%" stopColor="#DCE2C4" />
              <stop offset="100%" stopColor="#9CA764" />
            </linearGradient>
            <linearGradient id="hero-olive-bright" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#DCE2C4" />
              <stop offset="100%" stopColor="#9CA764" />
            </linearGradient>
            <linearGradient id="hero-shelf-wood" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#56633D" />
              <stop offset="100%" stopColor="#343D25" />
            </linearGradient>
            <linearGradient id="hero-robot-body" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FAF7EC" />
              <stop offset="55%" stopColor="#F1E8C7" />
              <stop offset="100%" stopColor="#9CA764" />
            </linearGradient>
            <linearGradient id="hero-robot-visor" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#20251C" />
              <stop offset="100%" stopColor="#343D25" />
            </linearGradient>
            <radialGradient id="hero-brain-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F1E8C7" stopOpacity="0.92" />
              <stop offset="65%" stopColor="#9CA764" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#343D25" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="hero-gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F1E8C7" />
              <stop offset="100%" stopColor="#C89B4B" />
            </linearGradient>
            <linearGradient id="hero-terracotta" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#D96B5C" />
              <stop offset="100%" stopColor="#B83B33" />
            </linearGradient>
            <linearGradient id="hero-sage" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#DCE2C4" />
              <stop offset="100%" stopColor="#6D7E4A" />
            </linearGradient>
            <filter id="hero-shadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#10130E" floodOpacity="0.6" />
            </filter>
            <filter id="hero-olive-shadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="0" stdDeviation="7" floodColor="#9CA764" floodOpacity="0.45" />
            </filter>
          </defs>

          {/* Subtle glowing 3D stage & isometric rings */}
          <ellipse cx="340" cy="366" rx="305" ry="26" fill="#293121" stroke="#9CA764" strokeOpacity="0.32" strokeWidth="1.5" />
          <ellipse cx="340" cy="366" rx="220" ry="14" fill="#9CA764" fillOpacity="0.14" />

          {/* Glowing animated data streams */}
          <path
            d="M 162 232 C 205 182, 232 145, 290 132"
            fill="none"
            stroke="#9CA764"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="animate-beam-flow"
            opacity="0.88"
          />
          <path
            d="M 148 118 C 202 104, 240 108, 286 118"
            fill="none"
            stroke="#F1E8C7"
            strokeWidth="2.2"
            strokeLinecap="round"
            className="animate-beam-flow"
            opacity="0.78"
          />
          <path
            d="M 392 126 C 446 116, 472 110, 514 114"
            fill="none"
            stroke="#DCE2C4"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="animate-beam-flow"
            opacity="0.88"
          />
          <path
            d="M 384 156 C 435 190, 466 230, 504 252"
            fill="none"
            stroke="#9CA764"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="animate-beam-flow"
            opacity="0.82"
          />

          {/* LEFT: 3D Retail Storefront + Shelves */}
          <g transform="translate(26, 174)" filter="url(#hero-shadow)">
            <rect x="0" y="34" width="204" height="148" rx="18" fill="url(#hero-olive-card)" stroke="#9CA764" strokeOpacity="0.4" strokeWidth="1.5" />
            <path d="M 192 40 L 210 52 L 210 172 Q 210 182 198 182 L 192 182 Z" fill="#181C15" opacity="0.85" />

            {/* Storefront Striped 3D Awning */}
            <path d="M -8 38 L 12 8 L 196 8 L 214 38 Z" fill="url(#hero-olive-cream)" />
            <path d="M 22 8 L 12 38 L 36 38 L 44 8 Z" fill="#FAF7EC" opacity="0.9" />
            <path d="M 74 8 L 66 38 L 90 38 L 96 8 Z" fill="#FAF7EC" opacity="0.9" />
            <path d="M 124 8 L 118 38 L 142 38 L 146 8 Z" fill="#FAF7EC" opacity="0.9" />
            <path d="M 172 8 L 168 38 L 192 38 L 194 8 Z" fill="#FAF7EC" opacity="0.9" />
            <g fill="#9CA764">
              <circle cx="4" cy="39" r="10" />
              <circle cx="28" cy="39" r="10" fill="#FAF7EC" />
              <circle cx="52" cy="39" r="10" />
              <circle cx="76" cy="39" r="10" fill="#FAF7EC" />
              <circle cx="100" cy="39" r="10" />
              <circle cx="124" cy="39" r="10" fill="#FAF7EC" />
              <circle cx="148" cy="39" r="10" />
              <circle cx="172" cy="39" r="10" fill="#FAF7EC" />
              <circle cx="196" cy="39" r="10" />
            </g>

            {/* Store Sign Pill */}
            <rect x="44" y="-12" width="116" height="22" rx="11" fill="#20251C" stroke="#9CA764" strokeWidth="1.5" />
            <circle cx="59" cy="-1" r="4" fill="#9CA764" className="animate-glow-pulse" />
            <text x="108" y="3" textAnchor="middle" fill="#FAF7EC" fontSize="9.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
              FRESH STORE #04
            </text>

            {/* Shop Window */}
            <rect x="14" y="58" width="122" height="106" rx="12" fill="#1C2118" stroke="#9CA764" strokeOpacity="0.38" strokeWidth="1.2" />
            <path d="M 22 64 L 54 64 L 30 156 L 18 156 Z" fill="#FAF7EC" opacity="0.06" />

            {/* Shelf 1 */}
            <rect x="22" y="96" width="106" height="6" rx="3" fill="url(#hero-shelf-wood)" />
            <g className="animate-float-slow">
              <rect x="30" y="72" width="16" height="24" rx="4" fill="url(#hero-olive-cream)" />
              <rect x="33" y="67" width="10" height="6" rx="2" fill="#FAF7EC" />
              <rect x="52" y="75" width="16" height="21" rx="4" fill="url(#hero-olive-bright)" />
              <rect x="55" y="70" width="10" height="5" rx="2" fill="#F1E8C7" />
            </g>
            <g className="animate-float-delayed">
              <rect x="76" y="76" width="20" height="20" rx="5" fill="url(#hero-sage)" />
              <circle cx="86" cy="86" r="4" fill="#FAF7EC" opacity="0.8" />
              <rect x="102" y="74" width="18" height="22" rx="4" fill="url(#hero-gold)" />
            </g>

            {/* Shelf 2 */}
            <rect x="22" y="142" width="106" height="6" rx="3" fill="url(#hero-shelf-wood)" />
            <rect x="28" y="122" width="34" height="20" rx="5" fill="#343D25" stroke="#9CA764" strokeWidth="1" />
            <circle cx="37" cy="122" r="5" fill="#D96B5C" />
            <circle cx="46" cy="121" r="5.5" fill="#9CA764" />
            <circle cx="54" cy="122" r="5" fill="#F1E8C7" />
            <rect x="70" y="114" width="14" height="28" rx="5" fill="url(#hero-olive-cream)" />
            <rect x="90" y="118" width="14" height="24" rx="5" fill="url(#hero-terracotta)" />
            <rect x="109" y="116" width="14" height="26" rx="5" fill="url(#hero-sage)" />

            {/* Store Door */}
            <rect x="146" y="74" width="44" height="106" rx="10" fill="#293121" stroke="#9CA764" strokeOpacity="0.45" strokeWidth="1.2" />
            <rect x="153" y="83" width="30" height="52" rx="6" fill="#20251C" />
            <circle cx="154" cy="144" r="3" fill="#F1E8C7" />
          </g>

          {/* SHOPKEEPER CHARACTER */}
          <g transform="translate(178, 250)">
            <g filter="url(#hero-shadow)" className="animate-float-slow">
              <ellipse cx="26" cy="106" rx="22" ry="6" fill="#10130E" opacity="0.6" />
              <rect x="10" y="44" width="32" height="44" rx="15" fill="url(#hero-sage)" />
              <rect x="14" y="52" width="24" height="32" rx="9" fill="url(#hero-olive-cream)" />
              <rect x="16" y="84" width="8" height="16" rx="4" fill="#343D25" />
              <rect x="28" y="84" width="8" height="16" rx="4" fill="#343D25" />
              <circle cx="26" cy="24" r="18" fill="#F6DFC9" />
              <path d="M 8 20 Q 12 4 28 4 Q 44 4 44 19 Z" fill="#343D25" />
              <rect x="22" y="14" width="24" height="6" rx="3" fill="#9CA764" />
              <circle cx="21" cy="24" r="2.3" fill="#20251C" />
              <circle cx="31" cy="24" r="2.3" fill="#20251C" />
              <path d="M 22 30 Q 26 33 30 30" fill="none" stroke="#6B3D24" strokeWidth="1.8" strokeLinecap="round" />
              <rect x="34" y="50" width="18" height="24" rx="4" fill="#20251C" stroke="#9CA764" strokeWidth="1.5" />
              <rect x="37" y="54" width="12" height="14" rx="2" fill="#9CA764" fillOpacity="0.32" />
              <circle cx="43" cy="61" r="2.5" fill="#F1E8C7" />
            </g>
          </g>

          {/* SHOPPER CHARACTER */}
          <g transform="translate(242, 266)">
            <g filter="url(#hero-shadow)" className="animate-float-delayed">
              <ellipse cx="22" cy="92" rx="18" ry="5" fill="#10130E" opacity="0.55" />
              <rect x="9" y="38" width="26" height="38" rx="13" fill="url(#hero-olive-bright)" />
              <rect x="13" y="72" width="7" height="14" rx="3.5" fill="#303329" />
              <rect x="24" y="72" width="7" height="14" rx="3.5" fill="#303329" />
              <circle cx="22" cy="21" r="15" fill="#F2D1B3" />
              <path d="M 7 20 Q 10 3 24 4 Q 36 5 37 18 Q 28 11 16 14 Z" fill="#303329" />
              <circle cx="18" cy="21" r="2" fill="#20251C" />
              <circle cx="26" cy="21" r="2" fill="#20251C" />
              <path d="M 19 26 Q 22 29 25 26" fill="none" stroke="#6B3D24" strokeWidth="1.6" strokeLinecap="round" />
              <rect x="-6" y="52" width="16" height="18" rx="4" fill="url(#hero-gold)" />
              <path d="M -2 52 Q 2 45 6 52" fill="none" stroke="#F1E8C7" strokeWidth="2" />
            </g>
          </g>

          {/* CENTER-TOP: ANIMATED 3D AI CORE ROBOT */}
          <g transform="translate(264, 52)">
            <g filter="url(#hero-shadow)" className="animate-float-medium">
              <ellipse cx="76" cy="180" rx="54" ry="12" fill="none" stroke="#9CA764" strokeWidth="2" strokeDasharray="6 4" opacity="0.78" />
              <ellipse cx="76" cy="180" rx="36" ry="7" fill="#9CA764" fillOpacity="0.25" className="animate-glow-pulse" />

              {/* Neural brain dome */}
              <circle cx="76" cy="34" r="30" fill="url(#hero-brain-glow)" className="animate-glow-pulse" />
              <path
                d="M 52 44 C 50 22, 66 12, 76 14 C 86 12, 102 22, 100 44 Z"
                fill="#343D25"
                stroke="#F1E8C7"
                strokeWidth="1.8"
              />
              <path
                d="M 62 34 C 62 24, 72 22, 74 28 C 76 20, 88 22, 88 34 C 88 39, 82 40, 76 38 C 70 40, 62 39, 62 34 Z"
                fill="none"
                stroke="#F1E8C7"
                strokeWidth="2.2"
                strokeLinecap="round"
                filter="url(#hero-olive-shadow)"
              />
              <circle cx="69" cy="30" r="2.2" fill="#FAF7EC" />
              <circle cx="83" cy="30" r="2.2" fill="#FAF7EC" />
              <circle cx="76" cy="24" r="2.2" fill="#DCE2C4" />

              {/* 3D Head */}
              <rect x="34" y="42" width="84" height="58" rx="24" fill="url(#hero-robot-body)" stroke="#FAF7EC" strokeOpacity="0.65" strokeWidth="1.5" />
              <rect x="24" y="58" width="12" height="24" rx="6" fill="url(#hero-olive-bright)" />
              <rect x="116" y="58" width="12" height="24" rx="6" fill="url(#hero-olive-bright)" />

              {/* Dark olive glass visor */}
              <rect x="44" y="52" width="64" height="36" rx="14" fill="url(#hero-robot-visor)" stroke="#9CA764" strokeOpacity="0.55" strokeWidth="1.2" />
              <g className="animate-robot-blink">
                <rect x="57" y="63" width="11" height="13" rx="5.5" fill="#DCE2C4" filter="url(#hero-olive-shadow)" />
                <rect x="84" y="63" width="11" height="13" rx="5.5" fill="#DCE2C4" filter="url(#hero-olive-shadow)" />
              </g>
              <path d="M 70 79 Q 76 83 82 79" fill="none" stroke="#F1E8C7" strokeWidth="2" strokeLinecap="round" />

              {/* Torso */}
              <rect x="48" y="104" width="56" height="52" rx="18" fill="url(#hero-robot-body)" stroke="#FAF7EC" strokeOpacity="0.5" strokeWidth="1.2" />
              <rect x="61" y="116" width="30" height="24" rx="8" fill="#20251C" stroke="#9CA764" strokeWidth="1.2" />
              <path d="M 67 128 L 72 128 L 75 121 L 79 135 L 82 128 L 86 128" fill="none" stroke="#F1E8C7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="28" y="110" width="15" height="34" rx="7.5" fill="url(#hero-olive-bright)" transform="rotate(14 35 127)" />
              <rect x="109" y="110" width="15" height="34" rx="7.5" fill="url(#hero-olive-bright)" transform="rotate(-14 116 127)" />
            </g>
          </g>

          {/* TOP-LEFT FEEDBACK BUBBLE */}
          <g transform="translate(26, 36)">
            <g filter="url(#hero-shadow)" className="animate-float-slow">
              <rect x="0" y="0" width="152" height="72" rx="16" fill="url(#hero-olive-card)" stroke="#9CA764" strokeOpacity="0.55" strokeWidth="1.4" />
              <path d="M 28 72 L 22 86 L 44 72 Z" fill="#262D1D" stroke="#9CA764" strokeOpacity="0.4" strokeWidth="1.2" />
              <g fill="#F1E8C7" transform="translate(14, 14)">
                <polygon points="6,0 7.8,4 12,4.4 8.8,7.2 9.8,11.4 6,9.2 2.2,11.4 3.2,7.2 0,4.4 4.2,4" />
                <polygon points="21,0 22.8,4 27,4.4 23.8,7.2 24.8,11.4 21,9.2 17.2,11.4 18.2,7.2 15,4.4 19.2,4" />
                <polygon points="36,0 37.8,4 42,4.4 38.8,7.2 39.8,11.4 36,9.2 32.2,11.4 33.2,7.2 30,4.4 34.2,4" />
                <polygon points="51,0 52.8,4 57,4.4 53.8,7.2 54.8,11.4 51,9.2 47.2,11.4 48.2,7.2 45,4.4 49.2,4" />
                <polygon points="66,0 67.8,4 72,4.4 68.8,7.2 69.8,11.4 66,9.2 62.2,11.4 63.2,7.2 60,4.4 64.2,4" fill="#56633D" />
              </g>
              <rect x="96" y="13" width="44" height="16" rx="8" fill="#9CA764" fillOpacity="0.25" />
              <text x="118" y="24" textAnchor="middle" fill="#F1E8C7" fontSize="8" fontWeight="700">
                REVIEW
              </text>
              <rect x="14" y="36" width="118" height="7" rx="3.5" fill="#DCE2C4" fillOpacity="0.45" />
              <rect x="14" y="49" width="84" height="7" rx="3.5" fill="#9CA764" fillOpacity="0.6" />
            </g>
          </g>

          {/* LANGUAGE BADGE */}
          <g transform="translate(154, 114)">
            <g filter="url(#hero-shadow)" className="animate-float-delayed">
              <rect x="0" y="0" width="92" height="34" rx="12" fill="url(#hero-olive-cream)" />
              <text x="46" y="21" textAnchor="middle" fill="#20251C" fontSize="9.5" fontWeight="800">
                EN · HI · TA
              </text>
            </g>
          </g>

          {/* TOP-RIGHT ALERT CARD */}
          <g transform="translate(476, 40)">
            <g filter="url(#hero-shadow)" className="animate-slide-card">
              <rect x="0" y="0" width="176" height="84" rx="16" fill="url(#hero-olive-card)" stroke="#9CA764" strokeOpacity="0.55" strokeWidth="1.4" />
              <circle cx="24" cy="25" r="12" fill="#D96B5C" fillOpacity="0.22" />
              <circle cx="24" cy="25" r="5" fill="#D96B5C" className="animate-glow-pulse" />
              <text x="44" y="23" fill="#FAF7EC" fontSize="10" fontWeight="700">
                Rising Store Alert
              </text>
              <text x="44" y="36" fill="#DCE2C4" fontSize="8.5" fontWeight="600">
                Freezer Bay #2 · +240%
              </text>
              <rect x="16" y="48" width="144" height="22" rx="8" fill="#20251C" stroke="#9CA764" strokeOpacity="0.38" />
              <circle cx="28" cy="59" r="3.5" fill="#9CA764" />
              <text x="38" y="62" fill="#F1E8C7" fontSize="8.5" fontWeight="600">
                Routed → Store Ops
              </text>
            </g>
          </g>

          {/* BOTTOM-RIGHT 3D ANALYTICS CARD */}
          <g transform="translate(454, 198)">
            <g filter="url(#hero-shadow)" className="animate-float-slow">
              <rect x="0" y="0" width="198" height="140" rx="18" fill="url(#hero-olive-card)" stroke="#DCE2C4" strokeOpacity="0.35" strokeWidth="1.5" />
              <text x="18" y="24" fill="#FAF7EC" fontSize="10.5" fontWeight="700">
                Live Store Pulse
              </text>
              <rect x="134" y="13" width="48" height="17" rx="8.5" fill="#9CA764" fillOpacity="0.28" />
              <text x="158" y="24.5" textAnchor="middle" fill="#F1E8C7" fontSize="8.5" fontWeight="700">
                94% AI
              </text>

              <g transform="translate(18, 42)">
                <line x1="0" y1="68" x2="162" y2="68" stroke="#56633D" strokeWidth="1" />
                <rect x="8" y="34" width="18" height="34" rx="5" fill="#56633D" className="animate-bar-dance" />
                <rect x="36" y="20" width="18" height="48" rx="5" fill="url(#hero-olive-bright)" className="animate-bar-dance" style={{ animationDelay: '0.25s' } as CSSProperties} />
                <rect x="64" y="28" width="18" height="40" rx="5" fill="#6D7E4A" className="animate-bar-dance" style={{ animationDelay: '0.5s' } as CSSProperties} />
                <rect x="92" y="8" width="18" height="60" rx="5" fill="url(#hero-olive-cream)" className="animate-bar-dance" style={{ animationDelay: '0.75s' } as CSSProperties} />
                <rect x="120" y="16" width="18" height="52" rx="5" fill="url(#hero-sage)" className="animate-bar-dance" style={{ animationDelay: '1s' } as CSSProperties} />
                <rect x="148" y="24" width="14" height="44" rx="5" fill="#9CA764" className="animate-bar-dance" style={{ animationDelay: '1.2s' } as CSSProperties} />
                <path d="M 16 32 L 45 18 L 73 25 L 101 6 L 129 12 L 155 18" fill="none" stroke="#FAF7EC" strokeWidth="2" strokeLinecap="round" />
                <circle cx="101" cy="6" r="3.5" fill="#F1E8C7" />
              </g>

              <rect x="18" y="118" width="162" height="10" rx="5" fill="#20251C" />
              <rect x="18" y="118" width="114" height="10" rx="5" fill="url(#hero-olive-cream)" />
            </g>
          </g>

          {/* Ambient Orbital Nodes */}
          <circle cx="242" cy="186" r="4.5" fill="#9CA764" className="animate-glow-pulse" />
          <circle cx="430" cy="84" r="4" fill="#F1E8C7" className="animate-glow-pulse" />
          <circle cx="432" cy="240" r="5" fill="#DCE2C4" className="animate-glow-pulse" />
        </svg>
      </div>
    </div>
  );
}

export function StepCollectChatterIllustration() {
  return (
    <svg viewBox="0 0 280 170" className="w-full h-40 select-none" aria-hidden="true">
      <defs>
        <linearGradient id="s1-olive" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F1E8C7" />
          <stop offset="100%" stopColor="#9CA764" />
        </linearGradient>
        <linearGradient id="s1-card" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#343D25" />
          <stop offset="100%" stopColor="#20251C" />
        </linearGradient>
      </defs>
      <g transform="translate(82, 74)">
        <rect x="0" y="18" width="116" height="62" rx="14" fill="url(#s1-card)" stroke="#9CA764" strokeOpacity="0.45" strokeWidth="1.4" />
        <path d="M -6 22 L 8 0 L 108 0 L 122 22 Z" fill="url(#s1-olive)" />
        <rect x="18" y="34" width="80" height="34" rx="8" fill="#1C2118" />
        <rect x="26" y="42" width="12" height="18" rx="3" fill="#9CA764" />
        <rect x="44" y="45" width="12" height="15" rx="3" fill="#DCE2C4" />
        <rect x="62" y="40" width="12" height="20" rx="3" fill="#F1E8C7" />
        <rect x="80" y="44" width="12" height="16" rx="3" fill="#C89B4B" />
      </g>
      <g transform="translate(22, 18)">
        <g className="animate-float-slow">
          <rect x="0" y="0" width="96" height="40" rx="12" fill="url(#s1-card)" stroke="#9CA764" strokeOpacity="0.5" strokeWidth="1.3" />
          <text x="14" y="18" fill="#F1E8C7" fontSize="10" fontWeight="700">★★★★★</text>
          <rect x="14" y="25" width="64" height="5" rx="2.5" fill="#DCE2C4" fillOpacity="0.5" />
        </g>
      </g>
      <g transform="translate(162, 14)">
        <g className="animate-float-delayed">
          <rect x="0" y="0" width="98" height="40" rx="12" fill="url(#s1-olive)" />
          <text x="49" y="18" textAnchor="middle" fill="#20251C" fontSize="9.5" fontWeight="800">STAFF NOTE</text>
          <rect x="18" y="25" width="62" height="5" rx="2.5" fill="#20251C" fillOpacity="0.32" />
        </g>
      </g>
      <circle cx="140" cy="64" r="3" fill="#F1E8C7" className="animate-glow-pulse" />
    </svg>
  );
}

export function StepAIBrainIllustration() {
  return (
    <svg viewBox="0 0 280 170" className="w-full h-40 select-none" aria-hidden="true">
      <defs>
        <linearGradient id="s2-bot" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FAF7EC" />
          <stop offset="100%" stopColor="#9CA764" />
        </linearGradient>
        <linearGradient id="s2-olive" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#DCE2C4" />
          <stop offset="100%" stopColor="#9CA764" />
        </linearGradient>
      </defs>
      <circle cx="140" cy="84" r="56" fill="#9CA764" fillOpacity="0.16" className="animate-glow-pulse" />
      <circle cx="140" cy="84" r="42" fill="none" stroke="#F1E8C7" strokeOpacity="0.35" strokeDasharray="5 5" className="animate-beam-flow" />

      <g transform="translate(94, 34)">
        <g className="animate-float-medium">
          <path d="M 28 22 C 28 4, 64 4, 64 22 Z" fill="#343D25" stroke="#F1E8C7" strokeWidth="1.6" />
          <path d="M 36 16 C 39 10, 46 11, 46 16 C 48 10, 56 10, 56 16" fill="none" stroke="#DCE2C4" strokeWidth="2" strokeLinecap="round" />
          <rect x="8" y="22" width="76" height="54" rx="22" fill="url(#s2-bot)" />
          <rect x="0" y="38" width="10" height="22" rx="5" fill="url(#s2-olive)" />
          <rect x="82" y="38" width="10" height="22" rx="5" fill="url(#s2-olive)" />
          <rect x="18" y="32" width="56" height="34" rx="13" fill="#20251C" stroke="#9CA764" strokeOpacity="0.55" />
          <g className="animate-robot-blink">
            <rect x="30" y="42" width="9" height="12" rx="4.5" fill="#F1E8C7" />
            <rect x="53" y="42" width="9" height="12" rx="4.5" fill="#F1E8C7" />
          </g>
          <rect x="24" y="82" width="44" height="24" rx="10" fill="#343D25" stroke="#9CA764" strokeOpacity="0.6" />
          <text x="46" y="97" textAnchor="middle" fill="#FAF7EC" fontSize="9.5" fontWeight="700">AI CORE</text>
        </g>
      </g>

      <g transform="translate(18, 42)">
        <g className="animate-float-slow">
          <rect x="0" y="0" width="64" height="24" rx="12" fill="#343D25" stroke="#9CA764" strokeOpacity="0.55" />
          <text x="32" y="15.5" textAnchor="middle" fill="#FAF7EC" fontSize="8.5" fontWeight="700">Hinglish</text>
        </g>
      </g>
      <g transform="translate(198, 96)">
        <g className="animate-float-delayed">
          <rect x="0" y="0" width="66" height="24" rx="12" fill="#B83B33" fillOpacity="0.28" stroke="#D96B5C" strokeOpacity="0.65" />
          <text x="33" y="15.5" textAnchor="middle" fill="#FAF7EC" fontSize="8.5" fontWeight="700">Urgent</text>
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
          <stop offset="0%" stopColor="#343D25" />
          <stop offset="100%" stopColor="#20251C" />
        </linearGradient>
        <linearGradient id="s3-olive" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F1E8C7" />
          <stop offset="100%" stopColor="#9CA764" />
        </linearGradient>
      </defs>
      <g transform="translate(26, 26)">
        <rect x="0" y="0" width="128" height="122" rx="16" fill="url(#s3-card)" stroke="#9CA764" strokeOpacity="0.45" strokeWidth="1.4" />
        <rect x="12" y="14" width="104" height="94" rx="10" fill="#1C2118" />
        <rect x="18" y="54" width="92" height="5" rx="2.5" fill="#56633D" />
        <rect x="18" y="96" width="92" height="5" rx="2.5" fill="#56633D" />
        <g className="animate-float-slow">
          <rect x="26" y="30" width="16" height="24" rx="4" fill="url(#s3-olive)" />
          <rect x="48" y="33" width="16" height="21" rx="4" fill="#DCE2C4" />
          <rect x="70" y="28" width="16" height="26" rx="4" fill="#D96B5C" />
          <rect x="92" y="34" width="16" height="20" rx="4" fill="#9CA764" />
        </g>
        <rect x="26" y="70" width="22" height="26" rx="5" fill="#DCE2C4" fillOpacity="0.85" />
        <rect x="54" y="74" width="22" height="22" rx="5" fill="#C89B4B" />
        <rect x="82" y="72" width="22" height="24" rx="5" fill="#9CA764" />
      </g>

      <g transform="translate(122, 42)">
        <g className="animate-slide-card">
          <rect x="0" y="0" width="136" height="78" rx="14" fill="#2A3220" stroke="#F1E8C7" strokeOpacity="0.45" strokeWidth="1.4" />
          <circle cx="20" cy="24" r="6" fill="#D96B5C" className="animate-glow-pulse" />
          <text x="32" y="27" fill="#FAF7EC" fontSize="9.5" fontWeight="700">Spike Detected</text>
          <text x="16" y="45" fill="#DCE2C4" fontSize="9" fontWeight="600">Store #12 · Chiller</text>
          <rect x="16" y="54" width="104" height="12" rx="6" fill="#9CA764" fillOpacity="0.22" />
          <rect x="16" y="54" width="76" height="12" rx="6" fill="url(#s3-olive)" />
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
          <stop offset="0%" stopColor="#343D25" />
          <stop offset="100%" stopColor="#20251C" />
        </linearGradient>
        <linearGradient id="s4-olive" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F1E8C7" />
          <stop offset="100%" stopColor="#9CA764" />
        </linearGradient>
      </defs>
      <g transform="translate(26, 20)">
        <g className="animate-float-slow">
          <rect x="0" y="0" width="192" height="114" rx="16" fill="url(#s4-card)" stroke="#9CA764" strokeOpacity="0.45" strokeWidth="1.4" />
          <circle cx="18" cy="16" r="3" fill="#D96B5C" />
          <circle cx="28" cy="16" r="3" fill="#F1E8C7" />
          <circle cx="38" cy="16" r="3" fill="#9CA764" />
          <rect x="18" y="34" width="22" height="58" rx="6" fill="#56633D" className="animate-bar-dance" />
          <rect x="48" y="46" width="22" height="46" rx="6" fill="url(#s4-olive)" className="animate-bar-dance" style={{ animationDelay: '0.2s' } as CSSProperties} />
          <rect x="78" y="28" width="22" height="64" rx="6" fill="#DCE2C4" className="animate-bar-dance" style={{ animationDelay: '0.4s' } as CSSProperties} />
          <rect x="108" y="38" width="22" height="54" rx="6" fill="url(#s4-olive)" className="animate-bar-dance" style={{ animationDelay: '0.6s' } as CSSProperties} />
          <rect x="138" y="22" width="22" height="70" rx="6" fill="#9CA764" className="animate-bar-dance" style={{ animationDelay: '0.8s' } as CSSProperties} />
        </g>
      </g>

      <g transform="translate(132, 92)">
        <g className="animate-float-delayed">
          <rect x="0" y="0" width="126" height="54" rx="13" fill="#20251C" stroke="#9CA764" strokeOpacity="0.7" strokeWidth="1.4" />
          <circle cx="24" cy="27" r="11" fill="#9CA764" />
          <path d="M 19 27 L 23 31 L 30 23" fill="none" stroke="#20251C" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <text x="42" y="24" fill="#FAF7EC" fontSize="9.5" fontWeight="700">Task Assigned</text>
          <text x="42" y="38" fill="#DCE2C4" fontSize="8.5" fontWeight="600">Store Ops · Ready</text>
        </g>
      </g>
    </svg>
  );
}
