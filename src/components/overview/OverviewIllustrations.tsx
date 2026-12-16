/**
 * Lightweight animated cartoon-style SVG illustrations for the Overview dashboard.
 * Strictly styled in the PULSEIQ Olive Green & Warm Cream palette.
 */

export function WelcomeRetailCartoon() {
  return (
    <svg
      viewBox="0 0 180 120"
      className="w-40 sm:w-44 h-auto shrink-0 select-none"
      aria-hidden="true"
    >
      {/* Soft sage ground shadow */}
      <ellipse cx="90" cy="108" rx="74" ry="8" fill="#DCE2C4" opacity="0.7" />

      {/* Supermarket building */}
      <rect x="34" y="40" width="96" height="64" rx="8" fill="#FAF7EC" stroke="#343D25" strokeWidth="2.5" />
      {/* Awning */}
      <path d="M28 42 C28 32, 38 26, 48 26 L116 26 C126 26, 136 32, 136 42 Z" fill="#343D25" />
      <rect x="36" y="40" width="18" height="10" rx="3" fill="#9CA764" />
      <rect x="54" y="40" width="18" height="10" rx="3" fill="#F1E8C7" />
      <rect x="72" y="40" width="18" height="10" rx="3" fill="#9CA764" />
      <rect x="90" y="40" width="18" height="10" rx="3" fill="#F1E8C7" />
      <rect x="108" y="40" width="18" height="10" rx="3" fill="#9CA764" />

      {/* Storefront shelves & window */}
      <rect x="44" y="58" width="44" height="34" rx="4" fill="#DCE2C4" stroke="#343D25" strokeWidth="1.8" />
      {/* Shelf rows */}
      <line x1="46" y1="70" x2="86" y2="70" stroke="#343D25" strokeWidth="1.5" />
      <line x1="46" y1="81" x2="86" y2="81" stroke="#343D25" strokeWidth="1.5" />
      {/* Tiny product boxes */}
      <rect x="50" y="62" width="7" height="7" rx="1.5" fill="#9CA764" />
      <rect x="60" y="63" width="6" height="6" rx="1.5" fill="#343D25" />
      <rect x="70" y="61" width="8" height="8" rx="1.5" fill="#F1E8C7" stroke="#343D25" strokeWidth="1" />
      <rect x="51" y="73" width="8" height="7" rx="1.5" fill="#FAF7EC" stroke="#343D25" strokeWidth="1" />
      <rect x="63" y="74" width="6" height="6" rx="1.5" fill="#9CA764" />
      <rect x="73" y="73" width="7" height="7" rx="1.5" fill="#343D25" />

      {/* Door */}
      <rect x="96" y="60" width="24" height="44" rx="4" fill="#343D25" />
      <rect x="100" y="65" width="16" height="18" rx="2" fill="#DCE2C4" opacity="0.85" />
      <circle cx="115" cy="88" r="2" fill="#F1E8C7" />

      {/* Animated miniature shopping cart */}
      <g className="animate-[floatGentle_4s_ease-in-out_infinite]">
        <rect x="135" y="74" width="26" height="16" rx="3" fill="#9CA764" stroke="#343D25" strokeWidth="2" />
        <path d="M130 70 L135 70 L138 90" fill="none" stroke="#343D25" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="141" cy="94" r="3" fill="#343D25" />
        <circle cx="156" cy="94" r="3" fill="#343D25" />
      </g>

      {/* Floating feedback bubble */}
      <g className="animate-[floatGentle_3.4s_ease-in-out_infinite]">
        <rect x="122" y="12" width="44" height="24" rx="8" fill="#FAF7EC" stroke="#343D25" strokeWidth="2" />
        <path d="M132 36 L128 43 L139 36" fill="#FAF7EC" stroke="#343D25" strokeWidth="2" strokeLinejoin="round" />
        <line x1="130" y1="21" x2="156" y2="21" stroke="#343D25" strokeWidth="2" strokeLinecap="round" />
        <line x1="130" y1="27" x2="148" y2="27" stroke="#9CA764" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function WorkflowCollectCartoon() {
  return (
    <svg viewBox="0 0 80 64" className="w-14 h-12 shrink-0 select-none" aria-hidden="true">
      <ellipse cx="40" cy="57" rx="26" ry="4" fill="#DCE2C4" />
      {/* Phone */}
      <rect x="18" y="14" width="24" height="40" rx="5" fill="#343D25" />
      <rect x="21" y="19" width="18" height="28" rx="2.5" fill="#FAF7EC" />
      <circle cx="30" cy="50.5" r="1.5" fill="#9CA764" />
      {/* Screen stars */}
      <circle cx="26" cy="26" r="2.2" fill="#9CA764" />
      <circle cx="32" cy="26" r="2.2" fill="#9CA764" />
      <line x1="24" y1="33" x2="36" y2="33" stroke="#343D25" strokeWidth="2" strokeLinecap="round" />
      <line x1="24" y1="38" x2="33" y2="38" stroke="#9CA764" strokeWidth="2" strokeLinecap="round" />
      {/* Speech bubble */}
      <g className="animate-[floatGentle_3.2s_ease-in-out_infinite]">
        <rect x="38" y="8" width="30" height="20" rx="6" fill="#9CA764" stroke="#343D25" strokeWidth="2" />
        <path d="M44 28 L40 34 L50 28" fill="#9CA764" stroke="#343D25" strokeWidth="2" strokeLinejoin="round" />
        <line x1="45" y1="16" x2="61" y2="16" stroke="#20251C" strokeWidth="2" strokeLinecap="round" />
        <line x1="45" y1="21" x2="56" y2="21" stroke="#FAF7EC" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function WorkflowAIRobotCartoon() {
  return (
    <svg viewBox="0 0 80 64" className="w-14 h-12 shrink-0 select-none" aria-hidden="true">
      <ellipse cx="40" cy="57" rx="26" ry="4" fill="#DCE2C4" />
      {/* Antenna */}
      <line x1="40" y1="10" x2="40" y2="17" stroke="#343D25" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="40" cy="8" r="3.5" fill="#9CA764" stroke="#343D25" strokeWidth="1.8" />
      {/* Robot head */}
      <rect x="21" y="17" width="38" height="28" rx="9" fill="#FAF7EC" stroke="#343D25" strokeWidth="2.2" />
      {/* Visor */}
      <rect x="26" y="23" width="28" height="13" rx="5" fill="#343D25" />
      {/* Friendly eyes */}
      <circle cx="34" cy="29.5" r="2.6" fill="#9CA764" />
      <circle cx="46" cy="29.5" r="2.6" fill="#F1E8C7" />
      {/* Smile / wave */}
      <path d="M35 40 Q40 43 45 40" fill="none" stroke="#343D25" strokeWidth="1.8" strokeLinecap="round" />
      {/* Ears */}
      <rect x="16" y="26" width="5" height="10" rx="2.5" fill="#9CA764" stroke="#343D25" strokeWidth="1.5" />
      <rect x="59" y="26" width="5" height="10" rx="2.5" fill="#9CA764" stroke="#343D25" strokeWidth="1.5" />
      {/* Base */}
      <rect x="28" y="45" width="24" height="9" rx="4" fill="#9CA764" stroke="#343D25" strokeWidth="2" />
    </svg>
  );
}

export function WorkflowFindProblemsCartoon() {
  return (
    <svg viewBox="0 0 80 64" className="w-14 h-12 shrink-0 select-none" aria-hidden="true">
      <ellipse cx="40" cy="57" rx="26" ry="4" fill="#DCE2C4" />
      {/* Store shelf report card */}
      <rect x="16" y="12" width="34" height="40" rx="5" fill="#FAF7EC" stroke="#343D25" strokeWidth="2.2" />
      <line x1="23" y1="22" x2="42" y2="22" stroke="#343D25" strokeWidth="2" strokeLinecap="round" />
      <line x1="23" y1="29" x2="39" y2="29" stroke="#9CA764" strokeWidth="2" strokeLinecap="round" />
      <rect x="23" y="36" width="18" height="8" rx="3" fill="#B83B33" opacity="0.2" stroke="#B83B33" strokeWidth="1.5" />
      {/* Magnifying glass */}
      <g className="animate-[floatGentle_3.8s_ease-in-out_infinite]">
        <circle cx="51" cy="30" r="12" fill="#F1E8C7" fillOpacity="0.88" stroke="#343D25" strokeWidth="2.4" />
        <line x1="59.5" y1="38.5" x2="67" y2="47" stroke="#343D25" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M51 24 L51 31" stroke="#B83B33" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="51" cy="35" r="1.4" fill="#B83B33" />
      </g>
    </svg>
  );
}

export function WorkflowTakeActionCartoon() {
  return (
    <svg viewBox="0 0 80 64" className="w-14 h-12 shrink-0 select-none" aria-hidden="true">
      <ellipse cx="40" cy="57" rx="26" ry="4" fill="#DCE2C4" />
      {/* Clipboard */}
      <rect x="20" y="13" width="40" height="41" rx="6" fill="#FAF7EC" stroke="#343D25" strokeWidth="2.2" />
      <rect x="31" y="9" width="18" height="7" rx="3" fill="#9CA764" stroke="#343D25" strokeWidth="1.8" />
      {/* Checklist items */}
      <circle cx="29" cy="25" r="3.5" fill="#2E6F40" />
      <path d="M27.3 25 L28.6 26.3 L31 23.7" fill="none" stroke="#FAF7EC" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="36" y1="25" x2="52" y2="25" stroke="#343D25" strokeWidth="2" strokeLinecap="round" />

      <circle cx="29" cy="36" r="3.5" fill="#2E6F40" />
      <path d="M27.3 36 L28.6 37.3 L31 34.7" fill="none" stroke="#FAF7EC" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="36" y1="36" x2="49" y2="36" stroke="#343D25" strokeWidth="2" strokeLinecap="round" />

      <circle cx="29" cy="46" r="3.5" fill="#9CA764" />
      <line x1="36" y1="46" x2="52" y2="46" stroke="#9CA764" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function EmptyWorkspaceCartoon() {
  return (
    <svg viewBox="0 0 220 130" className="w-48 h-auto mx-auto select-none" aria-hidden="true">
      <ellipse cx="110" cy="118" rx="86" ry="8" fill="#DCE2C4" opacity="0.75" />
      {/* Storefront */}
      <rect x="52" y="42" width="116" height="72" rx="10" fill="#FAF7EC" stroke="#343D25" strokeWidth="2.4" />
      <path d="M44 44 C44 34, 54 28, 64 28 L156 28 C166 28, 176 34, 176 44 Z" fill="#343D25" />
      <rect x="54" y="42" width="22" height="10" rx="3" fill="#9CA764" />
      <rect x="76" y="42" width="22" height="10" rx="3" fill="#F1E8C7" />
      <rect x="98" y="42" width="22" height="10" rx="3" fill="#9CA764" />
      <rect x="120" y="42" width="22" height="10" rx="3" fill="#F1E8C7" />
      <rect x="142" y="42" width="22" height="10" rx="3" fill="#9CA764" />
      {/* Window & door */}
      <rect x="64" y="62" width="52" height="36" rx="5" fill="#DCE2C4" stroke="#343D25" strokeWidth="1.8" />
      <rect x="128" y="64" width="28" height="50" rx="4" fill="#343D25" />
      <circle cx="150" cy="90" r="2.2" fill="#F1E8C7" />
      {/* Friendly floating chat bubbles */}
      <g className="animate-[floatGentle_3.6s_ease-in-out_infinite]">
        <rect x="20" y="20" width="42" height="24" rx="8" fill="#9CA764" stroke="#343D25" strokeWidth="2" />
        <line x1="28" y1="29" x2="54" y2="29" stroke="#20251C" strokeWidth="2" strokeLinecap="round" />
        <line x1="28" y1="35" x2="46" y2="35" stroke="#FAF7EC" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g className="animate-[floatGentle_4.2s_ease-in-out_infinite]">
        <rect x="158" y="14" width="44" height="24" rx="8" fill="#FAF7EC" stroke="#343D25" strokeWidth="2" />
        <circle cx="170" cy="26" r="2.4" fill="#9CA764" />
        <circle cx="180" cy="26" r="2.4" fill="#343D25" />
        <circle cx="190" cy="26" r="2.4" fill="#9CA764" />
      </g>
    </svg>
  );
}

export function FeedbackAnalyzerBotIcon() {
  return (
    <svg viewBox="0 0 44 44" className="w-10 h-10 shrink-0 select-none" aria-hidden="true">
      <rect x="4" y="4" width="36" height="36" rx="10" fill="#343D25" />
      <line x1="22" y1="7" x2="22" y2="11" stroke="#9CA764" strokeWidth="2" strokeLinecap="round" />
      <circle cx="22" cy="6.5" r="2" fill="#F1E8C7" />
      <rect x="10" y="11" width="24" height="18" rx="6" fill="#FAF7EC" />
      <rect x="13" y="15" width="18" height="8" rx="3.5" fill="#20251C" />
      <circle cx="18" cy="19" r="2" fill="#9CA764" />
      <circle cx="26" cy="19" r="2" fill="#F1E8C7" />
      <rect x="15" y="31" width="14" height="5" rx="2.5" fill="#9CA764" />
    </svg>
  );
}
