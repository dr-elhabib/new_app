'use client';

import * as React from 'react';
import { Download, File, Trash2, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooBinaryFileProps {
  filename?: string;
  sizeBytes?: number;
  onUpload?: (file: File) => void;
  onDownload?: () => void;
  onClear?: () => void;
  accept?: string;
  disabled?: boolean;
  className?: string;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function OdooBinaryFile({
  filename,
  sizeBytes,
  onUpload,
  onDownload,
  onClear,
  accept,
  disabled = false,
  className,
}: OdooBinaryFileProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUpload?.(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (disabled) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onUpload?.(file);
    }
  };

  if (!filename) {
    return (
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => !disabled && fileInputRef.current?.click()}
        className={cn(
          'flex flex-col items-center justify-center p-4 rounded-md border-2 border-dashed border-input/60 bg-muted/20 cursor-pointer',
          'transition-colors hover:bg-muted/40 hover:border-primary/50',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          disabled && 'opacity-50 cursor-not-allowed hover:bg-muted/20 hover:border-input/60',
          className
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          disabled={disabled}
          onChange={handleFileChange}
          className="hidden"
        />
        <Upload className="h-6 w-6 text-muted-foreground mb-1.5" />
        <span className="text-xs font-medium text-foreground">
          اختر ملفاً أو اسحبه هنا
        </span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex items-center justify-between p-2.5 rounded-md border border-input bg-card',
        'transition-colors',
        className
      )}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="p-1.5 rounded-sm bg-primary/10 text-primary shrink-0">
          <File className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{filename}</p>
          {sizeBytes && (
            <p className="text-xs text-muted-foreground">{formatBytes(sizeBytes)}</p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0 ms-2">
        {onDownload && (
          <button
            type="button"
            onClick={onDownload}
            aria-label="تحميل الملف"
            className={cn(
              'p-1.5 rounded-sm text-muted-foreground hover:text-primary hover:bg-muted',
              'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
            )}
          >
            <Download className="h-4 w-4" />
          </button>
        )}
        {onClear && !disabled && (
          <button
            type="button"
            onClick={onClear}
            aria-label="حذف الملف"
            className={cn(
              'p-1.5 rounded-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10',
              'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
            )}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
