import { AlertTriangle, CheckCircle2, Clock, Mail, RefreshCw, Settings } from 'lucide-react';
import { useEffect, useState } from 'react';
import { retryEmailNotification } from '../../services/intelligenceService';
import { EmailNotificationInfo } from '../../types/intelligence';

interface EmailNotificationBadgeProps {
  notification?: EmailNotificationInfo | null;
  onUpdated?: (updated: EmailNotificationInfo) => void;
  onOpenSettings?: () => void;
  showDepartment?: boolean;
  compact?: boolean;
}

export function EmailNotificationBadge({
  notification,
  onUpdated,
  onOpenSettings,
  showDepartment = false,
  compact = false,
}: EmailNotificationBadgeProps) {
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  useEffect(() => {
    setRetryError(null);
  }, [notification?.feedbackId, notification?.status, notification?.error]);

  if (!notification) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-[#5A604D]">
        <Mail className="w-3 h-3" aria-hidden="true" />
        <span>No urgent email needed</span>
      </span>
    );
  }

  const status = notification.status;
  const isRecipientMissing =
    notification.recipientConfigured === false ||
    Boolean(notification.missingEnvVar && notification.missingEnvVar.startsWith('DEPT_EMAIL_')) ||
    ((notification.error ?? '').toLowerCase().includes('missing recipient email configuration') &&
      notification.recipientConfigured !== true);

  const isConfigIssue =
    isRecipientMissing ||
    notification.missingEnvVar === 'RESEND_API_KEY' ||
    notification.missingEnvVar === 'EMAIL_FROM' ||
    (notification.error ?? '').toLowerCase().includes('verify a domain');

  const handleRetry = async () => {
    if (!notification.feedbackId || retrying) return;
    setRetrying(true);
    setRetryError(null);
    try {
      const updated = await retryEmailNotification(notification.feedbackId);
      onUpdated?.(updated);
    } catch (err) {
      setRetryError(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setRetrying(false);
    }
  };

  const badgeStyle =
    status === 'sent'
      ? 'text-[#2E6F40] bg-[#2E6F40]/12 border-[#2E6F40]/25'
      : status === 'pending'
      ? 'text-[#8D4F12] bg-[#B86A1B]/12 border-[#B86A1B]/25'
      : 'text-[#B83B33] bg-[#B83B33]/12 border-[#B83B33]/25';

  const statusLabel = status === 'sent' ? 'Sent' : status === 'pending' ? 'Pending' : 'Failed';
  const rawErr = retryError || notification.error;
  const displayError =
    !retryError &&
    notification.recipientConfigured &&
    rawErr &&
    rawErr.toLowerCase().includes('missing recipient email configuration')
      ? 'Recipient is now configured in Settings. Click Retry to send this alert.'
      : rawErr;

  return (
    <div className={compact ? 'inline-flex flex-wrap items-center gap-1.5' : 'space-y-1 text-right'}>
      <div className="inline-flex flex-wrap items-center justify-end gap-2">
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeStyle}`}>
          {status === 'sent' ? (
            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
          ) : status === 'pending' ? (
            <Clock className="w-3 h-3" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
          )}
          <span>Email: {statusLabel}</span>
        </span>

        {showDepartment && notification.department && (
          <span className="text-[11px] font-medium text-[#303329]">
            → {notification.department}
          </span>
        )}

        {!compact && (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
              isRecipientMissing
                ? 'text-[#8D4F12] bg-[#B86A1B]/10 border-[#B86A1B]/25'
                : 'text-[#2E6F40] bg-[#2E6F40]/8 border-[#2E6F40]/20'
            }`}
          >
            {isRecipientMissing
              ? `Recipient not set (${notification.missingEnvVar ?? 'DEPT_EMAIL'})`
              : 'Recipient configured'}
          </span>
        )}

        {status !== 'sent' && notification.feedbackId && (
          <button
            type="button"
            disabled={retrying}
            onClick={() => void handleRetry()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-[#343D25] bg-[#F1E8C7] hover:bg-[#DCE2C4] border border-[#DCE2C4] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${retrying ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{retrying ? 'Retrying...' : 'Retry'}</span>
          </button>
        )}

        {!compact && status !== 'sent' && isConfigIssue && onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-[#343D25] bg-[#DCE2C4]/70 hover:bg-[#DCE2C4] border border-[#9CA764]/45 transition-colors cursor-pointer"
          >
            <Settings className="w-3 h-3" aria-hidden="true" />
            <span>Configure in Settings</span>
          </button>
        )}
      </div>

      {!compact && status !== 'sent' && displayError && (
        <div
          className={`text-[11px] ${
            notification.recipientConfigured &&
            rawErr?.toLowerCase().includes('missing recipient email configuration')
              ? 'text-[#2E6F40]'
              : 'text-[#B83B33]'
          }`}
        >
          {displayError}
        </div>
      )}
    </div>
  );
}
