'use client';

import { Camera, Trash2, User } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooImageUploaderProps {
  src?: string | null;
  alt?: string;
  onChange?: (dataUrl: string) => void;
  onDelete?: () => void;
  shape?: 'circle' | 'square';
  size?: number | string;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  'data-testid'?: string;
}

export function OdooImageUploader({
  src,
  alt = 'الصورة الشخصية',
  onChange,
  onDelete,
  shape = 'circle',
  size = 80,
  disabled = false,
  readOnly = false,
  className,
  'data-testid': testId,
}: OdooImageUploaderProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || disabled || readOnly) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange?.(reader.result);
      }
    };
    reader.readAsDataURL(file);

    // Reset input value so same file can be selected again
    e.target.value = '';
  };

  const handleTriggerUpload = () => {
    if (disabled || readOnly) return;
    fileInputRef.current?.click();
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled || readOnly) return;
    onDelete?.();
  };

  const isInteractive = !disabled && !readOnly;
  const isCircle = shape === 'circle';
  const sizeStyle = typeof size === 'number' ? { width: `${size}px`, height: `${size}px` } : { width: size, height: size };

  return (
    <div
      data-testid={testId}
      style={sizeStyle}
      className={cn(
        'group relative flex shrink-0 items-center justify-center overflow-hidden border-2 border-dashed border-border bg-muted/30 shadow-2xs',
        isCircle ? 'rounded-full' : 'rounded-xl',
        isInteractive && 'hover:border-primary/50 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2',
        disabled && 'opacity-60 cursor-not-allowed',
        className,
      )}
    >
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        aria-label="تحميل ملف صورة"
        disabled={disabled || readOnly}
        onChange={handleFileChange}
        className="sr-only"
        tabIndex={-1}
      />

      {/* Render image or placeholder fallback */}
      {src ? (
        <img
          src={src}
          alt={alt}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          data-testid="image-uploader-fallback"
          className="flex h-full w-full items-center justify-center text-muted-foreground/50"
        >
          <User className="h-1/2 w-1/2" aria-hidden="true" />
        </div>
      )}

      {/* Hover & focus overlay actions */}
      {isInteractive && (
        <div
          className={cn(
            'absolute inset-0 flex items-center justify-center gap-1.5 bg-black/50 backdrop-blur-2xs opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100',
            isCircle ? 'rounded-full' : 'rounded-xl',
          )}
        >
          {/* Upload / Edit Button */}
          <button
            type="button"
            onClick={handleTriggerUpload}
            aria-label={src ? 'تغيير الصورة' : 'إضافة صورة'}
            className="flex size-7 items-center justify-center rounded-full bg-background/90 text-foreground shadow-xs transition-colors hover:bg-background hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Camera className="size-3.5" aria-hidden="true" />
          </button>

          {/* Delete Button (if src is present or onDelete provided) */}
          {(src || onDelete) && (
            <button
              type="button"
              onClick={handleDelete}
              aria-label="حذف الصورة"
              className="flex size-7 items-center justify-center rounded-full bg-background/90 text-destructive shadow-xs transition-colors hover:bg-destructive hover:text-destructive-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
