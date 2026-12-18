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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#20251C]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="User profile"
    >
      <div className="w-full max-w-md bg-[#FAF7EC] rounded-2xl border border-[#DCE2C4] shadow-2xl overflow-hidden text-[#303329]">
        <div className="px-6 py-4 border-b border-[#DCE2C4] flex items-center justify-between bg-[#F1E8C7]/60">
          <h2 className="text-base font-semibold text-[#303329]">Your Profile</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile modal"
            className="p-1.5 rounded-lg text-[#5A604D] hover:text-[#303329] hover:bg-[#DCE2C4]/60"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#343D25] text-[#FAF7EC] font-bold text-base flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="text-base font-semibold text-[#303329] truncate">{userName}</div>
              <div className="text-xs text-[#5A604D] truncate">{userEmail}</div>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#DCE2C4] text-xs">
            <div className="flex items-center justify-between py-1">
              <span className="inline-flex items-center gap-2 text-[#5A604D]">
                <User className="w-3.5 h-3.5" />
                <span>Account Name</span>
              </span>
              <span className="text-[#303329] font-medium">{userName}</span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="inline-flex items-center gap-2 text-[#5A604D]">
                <Mail className="w-3.5 h-3.5" />
                <span>Email</span>
              </span>
              <span className="text-[#303329] font-mono">{userEmail}</span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="inline-flex items-center gap-2 text-[#5A604D]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#2E6F40]" />
                <span>Sign-In Method</span>
              </span>
              <span className="text-[#343D25] capitalize font-semibold">{provider}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-[#DCE2C4] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="flex-1 py-2 px-3 text-xs font-medium text-[#303329] bg-[#F1E8C7] hover:bg-[#DCE2C4] border border-[#DCE2C4] rounded-lg transition-colors"
            >
              Account Settings
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex-1 py-2 px-3 text-xs font-semibold text-[#B83B33] bg-[#B83B33]/10 hover:bg-[#B83B33]/18 border border-[#B83B33]/30 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors"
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
