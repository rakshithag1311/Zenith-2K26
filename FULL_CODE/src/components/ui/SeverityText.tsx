import { AlertOctagon, AlertTriangle, CheckCircle2, Clock, Info, MinusCircle, ShieldAlert } from 'lucide-react';
import { ActionStatus, PolicyFlag, Severity } from '../../types/intelligence';

export function SeverityText({ severity, showIcon = true }: { severity: Severity; showIcon?: boolean }) {
  const config: Record<Severity, { color: string; Icon: typeof AlertOctagon }> = {
    Critical: { color: 'text-[#B83B33]', Icon: AlertOctagon },
    High: { color: 'text-[#B86A1B]', Icon: AlertTriangle },
    Medium: { color: 'text-[#6C7838]', Icon: Info },
    Low: { color: 'text-[#495E45]', Icon: CheckCircle2 },
  };
  const { color, Icon } = config[severity];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${color}`}>
      {showIcon && <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      <span>{severity}</span>
    </span>
  );
}

export function ActionStatusText({ status }: { status: ActionStatus }) {
  const styles: Record<ActionStatus, { color: string; Icon: typeof Clock }> = {
    Pending: { color: 'text-[#B86A1B]', Icon: Clock },
    'In Progress': { color: 'text-[#343D25]', Icon: Clock },
    Resolved: { color: 'text-[#2E6F40]', Icon: CheckCircle2 },
    New: { color: 'text-[#B86A1B]', Icon: Info },
    'Under Review': { color: 'text-[#B86A1B]', Icon: Clock },
    Assigned: { color: 'text-[#6C7838]', Icon: Clock },
    Rejected: { color: 'text-[#5A604D]', Icon: MinusCircle },
  };
  const { color, Icon } = styles[status] ?? styles.Pending;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function PolicyFlagNote({ flag }: { flag: PolicyFlag }) {
  if (!flag) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B83B33] whitespace-nowrap">
      <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Mandatory Policy · {flag}</span>
    </span>
  );
}
