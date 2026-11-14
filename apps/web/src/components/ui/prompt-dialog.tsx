'use client';

import * as React from 'react';
import { Button } from './button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './dialog';
import { Input } from './input';
import { Label } from './label';

export interface PromptDialogField {
  name: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  multiline?: boolean;
}

export interface PromptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  fields: PromptDialogField[];
  submitLabel?: string;
  cancelLabel?: string;
  onSubmit: (values: Record<string, string>) => void | Promise<void>;
}

export function PromptDialog({
  open,
  onOpenChange,
  title,
  description,
  fields,
  submitLabel = 'حفظ',
  cancelLabel = 'إلغاء',
  onSubmit,
}: PromptDialogProps) {
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [submitting, setSubmitting] = React.useState(false);
  const firstInputRef = React.useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  React.useEffect(() => {
    if (open) {
      setValues({});
      setErrors({});
      setSubmitting(false);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};
    for (const field of fields) {
      if (field.required && !values[field.name]?.trim()) {
        newErrors[field.name] = 'هذا الحقل مطلوب';
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(values);
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          firstInputRef.current?.focus();
        }}
      >
        <form onSubmit={handleSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>

          <div className="mt-4 space-y-4">
            {fields.map((field, idx) => (
              <div key={field.name} className="space-y-1.5">
                <Label htmlFor={field.name} className="text-sm font-medium">
                  {field.label}
                </Label>

                {field.multiline ? (
                  <textarea
                    id={field.name}
                    ref={
                      idx === 0
                        ? (firstInputRef as React.RefObject<HTMLTextAreaElement>)
                        : undefined
                    }
                    value={values[field.name] ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setValues((prev) => ({ ...prev, [field.name]: val }));
                      if (errors[field.name]) {
                        setErrors((prev) => ({ ...prev, [field.name]: '' }));
                      }
                    }}
                    placeholder={field.placeholder}
                    aria-invalid={!!errors[field.name]}
                    className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                ) : (
                  <Input
                    id={field.name}
                    ref={
                      idx === 0 ? (firstInputRef as React.RefObject<HTMLInputElement>) : undefined
                    }
                    value={values[field.name] ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setValues((prev) => ({ ...prev, [field.name]: val }));
                      if (errors[field.name]) {
                        setErrors((prev) => ({ ...prev, [field.name]: '' }));
                      }
                    }}
                    placeholder={field.placeholder}
                    aria-invalid={!!errors[field.name]}
                  />
                )}

                {errors[field.name] ? (
                  <p role="alert" className="text-xs text-destructive">
                    {errors[field.name]}
                  </p>
                ) : null}
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              {cancelLabel}
            </Button>
            <Button type="submit" aria-busy={submitting} disabled={submitting}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
