import * as React from 'react';
import { AlertCircle, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooCountdownTimerProps {
  targetDate: string | Date;
  label?: string;
  onExpire?: () => void;
  className?: string;
}

export const OdooCountdownTimer: React.FC<OdooCountdownTimerProps> = ({
  targetDate,
  label,
  onExpire,
  className,
}) => {
  const targetTime = React.useMemo(() => {
    return typeof targetDate === 'string'
      ? new Date(targetDate).getTime()
      : targetDate.getTime();
  }, [targetDate]);

  const [timeLeft, setTimeLeft] = React.useState<number>(() => targetTime - Date.now());
  const hasExpiredRef = React.useRef(false);

  React.useEffect(() => {
    const checkTime = () => {
      const remaining = targetTime - Date.now();
      setTimeLeft(remaining);

      if (remaining <= 0 && !hasExpiredRef.current) {
        hasExpiredRef.current = true;
        onExpire?.();
      }
    };

    checkTime();
    const interval = setInterval(checkTime, 1000);
    return () => clearInterval(interval);
  }, [targetTime, onExpire]);

  const isExpired = timeLeft <= 0;

  const days = Math.floor(Math.max(0, timeLeft) / (1000 * 60 * 60 * 24));
  const hours = Math.floor((Math.max(0, timeLeft) % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((Math.max(0, timeLeft) % (1000 * 60 * 60)) / (1000 * 60));

  let timeString = '';
  if (isExpired) {
    timeString = 'منتهي الصلاحية';
  } else if (days > 0) {
    timeString = `${days} يوم و ${hours} ساعة`;
  } else {
    timeString = `${hours} ساعة و ${minutes} دقيقة`;
  }

  const urgencyClasses = isExpired
    ? 'bg-destructive/10 text-destructive border-destructive/20'
    : days === 0
      ? 'bg-destructive/10 text-destructive border-destructive/20 animate-pulse'
      : days < 3
        ? 'bg-amber-500/10 text-amber-600 border-amber-500/20'
        : 'bg-muted/40 text-foreground border-border';

  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors',
        urgencyClasses,
        className
      )}
    >
      {isExpired ? (
        <AlertCircle className="h-3.5 w-3.5 text-destructive" />
      ) : (
        <Clock className="h-3.5 w-3.5 opacity-70" />
      )}

      {label && <span className="font-semibold text-foreground/90">{label}</span>}

      <span>{timeString}</span>
    </div>
  );
};
