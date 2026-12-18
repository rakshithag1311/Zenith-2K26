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
        className="text-[#5A604D] hover:text-[#303329] transition-colors p-0.5 rounded focus-visible:outline-2 focus-visible:outline-[#343D25]"
        aria-label="More information"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {visible && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 px-3 py-2 text-xs leading-relaxed text-[#FAF7EC] bg-[#343D25] border border-[#9CA764]/45 rounded-lg shadow-xl z-40 pointer-events-none"
        >
          {content}
        </span>
      )}
    </span>
  );
}
