import { HelpCircle } from 'lucide-react';
import { useState } from 'react';

interface TooltipProps {
  content: string;
}

export function InfoTooltip({ content }: TooltipProps) {
  const [visible, setVisible] = useState(false);

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      <button
        type="button"
        className="text-slate-400 hover:text-slate-200 transition-colors p-0.5 rounded focus-visible:outline-2 focus-visible:outline-[#9275FF]"
        aria-label="More information"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {visible && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 px-3 py-2 text-xs leading-relaxed text-slate-100 bg-[#182341] border border-white/15 rounded-lg shadow-xl z-40 pointer-events-none"
        >
          {content}
        </span>
      )}
    </span>
  );
}
