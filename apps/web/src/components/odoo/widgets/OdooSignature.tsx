'use client';

import * as React from 'react';
import { RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooSignatureProps {
  value?: string | null;
  onChange?: (dataUrl: string | null) => void;
  readOnly?: boolean;
  width?: number;
  height?: number;
  className?: string;
  'aria-label'?: string;
}

export function OdooSignature({
  value,
  onChange,
  readOnly = false,
  width = 400,
  height = 150,
  className,
  'aria-label': ariaLabel = 'توقيع إلكتروني',
}: OdooSignatureProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = React.useState(false);
  const [hasDrawn, setHasDrawn] = React.useState(false);

  // Initialize canvas
  React.useEffect(() => {
    if (readOnly || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1e293b'; // slate-800
  }, [readOnly]);

  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return { x: 0, y: 0 };
    const rect = canvasRef.current.getBoundingClientRect();
    if ('touches' in e) {
      const touch = e.touches[0];
      if (!touch) return { x: 0, y: 0 };
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      };
    }
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (readOnly) return;
    setIsDrawing(true);
    setHasDrawn(true);
    const { x, y } = getCoordinates(e);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || readOnly) return;
    const { x, y } = getCoordinates(e);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  };

  const stopDrawing = () => {
    if (!isDrawing || readOnly) return;
    setIsDrawing(false);
    if (canvasRef.current && hasDrawn) {
      try {
        const dataUrl = canvasRef.current.toDataURL('image/png');
        onChange?.(dataUrl);
      } catch {
        // canvas toDataURL fallback
      }
    }
  };

  const handleClear = () => {
    if (readOnly) return;
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasDrawn(false);
    onChange?.(null);
  };

  if (readOnly) {
    if (!value) {
      return (
        <div
          className={cn(
            'flex items-center justify-center rounded-md border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground',
            className
          )}
          style={{ width: `${width}px`, height: `${height}px` }}
        >
          لا يوجد توقيع
        </div>
      );
    }

    return (
      <div
        className={cn(
          'relative rounded-md border border-border bg-white p-2 flex items-center justify-center',
          className
        )}
        style={{ width: `${width}px`, height: `${height}px` }}
      >
        <img
          src={value}
          alt="توقيع"
          className="max-h-full max-w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div className={cn('space-y-2 inline-block', className)}>
      <div
        className={cn(
          'relative rounded-md border border-input bg-white overflow-hidden',
          'transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:border-ring'
        )}
      >
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          aria-label={ariaLabel}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="touch-none cursor-crosshair block"
        />
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleClear}
          aria-label="مسح التوقيع"
          className={cn(
            'inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded text-muted-foreground hover:text-foreground hover:bg-muted/60',
            'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
          )}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>مسح التوقيع</span>
        </button>
      </div>
    </div>
  );
}
