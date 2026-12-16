import { X } from 'lucide-react';
import { ReactNode, useEffect } from 'react';

interface SlideOverDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function SlideOverDrawer({ open, onClose, title, subtitle, children }: SlideOverDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div
        className="fixed inset-0 bg-[#20251C]/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-2xl h-full bg-[#FAF7EC] border-l border-[#DCE2C4] shadow-2xl flex flex-col text-[#303329]">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#DCE2C4] bg-[#F1E8C7]/55">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#303329] tracking-tight truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[#5A604D] mt-1">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#5A604D] hover:text-[#303329] hover:bg-[#DCE2C4]/60 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#343D25]"
            aria-label="Close detail panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">{children}</div>
      </aside>
    </div>
  );
}
