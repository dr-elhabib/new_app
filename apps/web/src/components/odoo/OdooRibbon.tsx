import { cn } from '@/lib/utils';

export type OdooRibbonVariant = 'danger' | 'warning' | 'info' | 'success';

export interface OdooRibbonProps {
  text: string;
  variant?: OdooRibbonVariant;
  className?: string;
}

const variantStyles: Record<OdooRibbonVariant, string> = {
  danger: 'bg-red-500 text-white',
  warning: 'bg-amber-500 text-white',
  info: 'bg-sky-500 text-white',
  success: 'bg-emerald-500 text-white',
};

export function OdooRibbon({ text, variant = 'danger', className }: OdooRibbonProps) {
  return (
    <div
      data-ribbon
      className={cn(
        'absolute -top-1 -start-1 z-10 rounded-ts-xl rounded-be-lg px-3 py-1 font-bold text-[11px] shadow-sm select-none tracking-wide uppercase',
        variantStyles[variant],
        className,
      )}
    >
      <span>{text}</span>
    </div>
  );
}
