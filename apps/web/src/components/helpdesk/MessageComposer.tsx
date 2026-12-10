'use client';

import { useState } from 'react';
import { ImagePlus, Send, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function MessageComposer({
  maxLength,
  allowImages,
  quickReplies,
  onSend,
}: {
  maxLength: number;
  allowImages: boolean;
  quickReplies?: string[];
  onSend: (body: string, images: File[]) => Promise<void>;
}) {
  const [body, setBody] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (images.length + selected.length > 3) {
      setError('الحد الأقصى هو 3 صور لكل رسالة.');
      return;
    }
    setError(null);
    setImages((prev) => [...prev, ...selected]);
  };

  const removeImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed) {
      setError('يرجى كتابة رسالة قبل الإرسال.');
      return;
    }
    if (trimmed.length > maxLength) {
      setError(`الحد الأقصى للرسالة هو ${maxLength} حرف.`);
      return;
    }

    setSending(true);
    setError(null);
    try {
      await onSend(trimmed, images);
      setBody('');
      setImages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر إرسال الرسالة.');
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5">
      {quickReplies && quickReplies.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
            <Sparkles className="size-3" aria-hidden="true" />
            <span>ردود سريعة:</span>
          </span>
          {quickReplies.map((reply) => (
            <button
              key={reply}
              type="button"
              onClick={() => setBody(reply)}
              className="rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-[11px] text-foreground hover:bg-muted transition-colors"
            >
              {reply}
            </button>
          ))}
        </div>
      )}

      <label className="sr-only" htmlFor="helpdesk-composer-body">
        نص الرسالة
      </label>
      <textarea
        id="helpdesk-composer-body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={maxLength}
        rows={3}
        placeholder="اكتب رسالتك هنا…"
        className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
      />

      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((file, idx) => (
            <span
              key={`${file.name}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs"
            >
              <span className="truncate max-w-40">{file.name}</span>
              <button
                type="button"
                aria-label={`إزالة ${file.name}`}
                onClick={() => removeImage(idx)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        {allowImages ? (
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground">
            <ImagePlus className="size-3.5" aria-hidden="true" />
            <span>إرفاق صور ({images.length}/3)</span>
            <input
              type="file"
              accept="image/png,image/jpeg"
              multiple
              onChange={handleFiles}
              className="sr-only"
            />
          </label>
        ) : (
          <span />
        )}

        <Button type="submit" size="sm" disabled={sending} className="gap-1.5">
          <Send className="size-3.5" aria-hidden="true" />
          <span>{sending ? 'جاري الإرسال…' : 'إرسال'}</span>
        </Button>
      </div>
    </form>
  );
}
