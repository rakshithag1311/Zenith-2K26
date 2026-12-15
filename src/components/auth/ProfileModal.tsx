import { LogOut, Mail, ShieldCheck, User, X } from 'lucide-react';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  userName: string;
  userEmail: string;
  provider: string;
  onOpenSettings: () => void;
  onLogout: () => void;
}

export function ProfileModal({
  open,
  onClose,
  userName,
  userEmail,
  provider,
  onOpenSettings,
  onLogout,
}: ProfileModalProps) {
  if (!open) return null;

  const initials = userName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'U';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050814]/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="User profile"
    >
      <div className="w-full max-w-md surface-panel-elevated rounded-2xl border border-white/12 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/8 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Your Profile</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#9275FF] to-[#42D9E8] text-[#0B1020] font-bold text-base flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="text-base font-semibold text-white truncate">{userName}</div>
              <div className="text-xs text-slate-400 truncate">{userEmail}</div>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-white/8 text-xs">
            <div className="flex items-center justify-between py-1">
              <span className="inline-flex items-center gap-2 text-slate-400">
                <User className="w-3.5 h-3.5" />
                <span>Account Name</span>
              </span>
              <span className="text-white font-medium">{userName}</span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="inline-flex items-center gap-2 text-slate-400">
                <Mail className="w-3.5 h-3.5" />
                <span>Email</span>
              </span>
              <span className="text-white font-mono">{userEmail}</span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="inline-flex items-center gap-2 text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-[#34D399]" />
                <span>Sign-In Method</span>
              </span>
              <span className="text-[#42D9E8] capitalize font-medium">{provider}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-white/8 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="flex-1 py-2 px-3 text-xs font-medium text-slate-200 bg-white/6 hover:bg-white/10 border border-white/10 rounded-lg transition-colors"
            >
              Account Settings
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex-1 py-2 px-3 text-xs font-semibold text-white bg-[#FF6B7A]/20 hover:bg-[#FF6B7A]/30 border border-[#FF6B7A]/40 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
