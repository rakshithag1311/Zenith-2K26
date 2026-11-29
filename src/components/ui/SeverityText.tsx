import { AlertOctagon, AlertTriangle, CheckCircle2, Clock, Info, MinusCircle, ShieldAlert } from 'lucide-react';
import { ActionStatus, PolicyFlag, Severity } from '../../types/intelligence';

export function SeverityText({ severity, showIcon = true }: { severity: Severity; showIcon?: boolean }) {
  const config: Record<Severity, { color: string; Icon: typeof AlertOctagon }> = {
    Critical: { color: 'text-[#FF6B7A]', Icon: AlertOctagon },
    High: { color: 'text-[#F5A623]', Icon: AlertTriangle },
    Medium: { color: 'text-[#9275FF]', Icon: Info },
    Low: { color: 'text-[#42D9E8]', Icon: CheckCircle2 },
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
    New: { color: 'text-[#42D9E8]', Icon: Info },
    'Under Review': { color: 'text-[#F5A623]', Icon: Clock },
    Assigned: { color: 'text-[#9275FF]', Icon: Clock },
    'In Progress': { color: 'text-[#B59EFF]', Icon: Clock },
    Resolved: { color: 'text-[#34D399]', Icon: CheckCircle2 },
    Rejected: { color: 'text-slate-400', Icon: MinusCircle },
  };
  const { color, Icon } = styles[status];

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
    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#FF6B7A] whitespace-nowrap">
      <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Mandatory Policy · {flag}</span>
    </span>
  );
}
