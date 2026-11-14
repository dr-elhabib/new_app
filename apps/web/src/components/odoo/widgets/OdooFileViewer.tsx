import * as React from 'react';
import { Download, FileText } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export interface OdooFileViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fileUrl: string;
  fileName: string;
  fileType?: 'image' | 'pdf' | 'document';
  onDownload?: () => void;
  className?: string;
}

export const OdooFileViewer: React.FC<OdooFileViewerProps> = ({
  open,
  onOpenChange,
  fileUrl,
  fileName,
  fileType = 'document',
  onDownload,
  className,
}) => {
  const handleDownload = () => {
    if (onDownload) {
      onDownload();
    } else {
      const a = document.createElement('a');
      a.href = fileUrl;
      a.download = fileName;
      a.target = '_blank';
      a.rel = 'noreferrer noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const isImage =
    fileType === 'image' ||
    /\.(png|jpe?g|gif|webp|svg)$/i.test(fileName || fileUrl);
  const isPdf = fileType === 'pdf' || /\.pdf$/i.test(fileName || fileUrl);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn('sm:max-w-2xl max-h-[90vh] flex flex-col', className)}>
        <DialogHeader className="flex flex-row items-center justify-between pe-8">
          <DialogTitle className="truncate text-base">{fileName}</DialogTitle>
          <button
            type="button"
            onClick={handleDownload}
            aria-label="تحميل الملف"
            className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            <span>تحميل</span>
          </button>
        </DialogHeader>

        <div className="mt-4 flex-1 overflow-auto flex items-center justify-center min-h-[300px] bg-muted/20 rounded-md border border-border/60 p-2">
          {isImage ? (
            <img
              src={fileUrl}
              alt={fileName}
              className="max-h-[65vh] max-w-full object-contain rounded"
            />
          ) : isPdf ? (
            <iframe
              src={fileUrl}
              title={fileName}
              className="w-full h-[65vh] rounded border-0"
            />
          ) : (
            <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
              <FileText className="h-16 w-16 mb-3 opacity-60 text-primary" />
              <p className="text-sm font-medium text-foreground mb-1">{fileName}</p>
              <p className="text-xs mb-4">لا تتوفر معاينة مباشرة لهذا النوع من الملفات</p>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground shadow hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
              >
                <Download className="h-4 w-4" />
                <span>تحميل الملف</span>
              </button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
