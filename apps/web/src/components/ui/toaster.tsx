'use client';

import * as ToastPrimitive from '@radix-ui/react-toast';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TOAST_DURATION, dismissToast, useToasts, type ToastVariant } from './use-toast';

const variantClasses: Record<ToastVariant, string> = {
  default: 'border-border bg-card text-card-foreground',
  destructive: 'border-destructive/40 bg-card text-destructive',
  success: 'border-success/40 bg-card text-success',
};

function Toaster() {
  const toasts = useToasts();

  return (
    <ToastPrimitive.Provider duration={TOAST_DURATION} swipeDirection="left">
      {toasts.map((item) => (
        <ToastPrimitive.Root
          key={item.id}
          open
          duration={TOAST_DURATION}
          onOpenChange={(open) => {
            if (!open) dismissToast(item.id);
          }}
          className={cn(
            'flex items-start gap-3 rounded-xl border p-4 shadow-lg data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-2 motion-reduce:animate-none',
            variantClasses[item.variant ?? 'default'],
          )}
        >
          <div className="flex-1">
            <ToastPrimitive.Title className="text-sm font-semibold">
              {item.title}
            </ToastPrimitive.Title>
            {item.description ? (
              <ToastPrimitive.Description className="mt-1 text-sm text-muted-foreground">
                {item.description}
              </ToastPrimitive.Description>
            ) : null}
            {item.action ? (
              <ToastPrimitive.Action
                altText={item.action.label}
                onClick={() => {
                  item.action?.onClick();
                  dismissToast(item.id);
                }}
                className="mt-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                {item.action.label}
              </ToastPrimitive.Action>
            ) : null}
          </div>
          <ToastPrimitive.Close
            aria-label="إغلاق الإشعار"
            className="rounded-sm opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </ToastPrimitive.Close>
        </ToastPrimitive.Root>
      ))}
      <ToastPrimitive.Viewport
        aria-live="polite"
        className="fixed bottom-4 end-4 z-[100] flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-2"
      />
    </ToastPrimitive.Provider>
  );
}

export { Toaster };
