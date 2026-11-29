'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';

export type SupportMediaKind =
  | { type: 'image'; src: string }
  | { type: 'video'; src: string }
  | { type: 'embed'; src: string }
  | { type: 'link'; href: string };

const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i;
const VIDEO_EXT_RE = /\.(mp4|webm|ogg|mov|m4v)$/i;

function extractPathname(rawUrl: string): string {
  try {
    return new URL(rawUrl, 'https://example.invalid').pathname;
  } catch {
    return rawUrl.split(/[?#]/)[0] ?? rawUrl;
  }
}

function toYouTubeEmbed(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    let id: string | null = null;
    if (host === 'youtu.be') {
      id = u.pathname.split('/').filter(Boolean)[0] ?? null;
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') {
        id = u.searchParams.get('v');
      } else if (u.pathname.startsWith('/embed/') || u.pathname.startsWith('/shorts/')) {
        id = u.pathname.split('/')[2] ?? null;
      }
    }
    return id && /^[a-zA-Z0-9_-]{6,}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  } catch {
    return null;
  }
}

function toVimeoEmbed(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'vimeo.com') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
    }
    if (host === 'player.vimeo.com' && u.pathname.startsWith('/video/')) {
      return rawUrl;
    }
    return null;
  } catch {
    return null;
  }
}

/** Classifies a help support URL into inline image/video/embed or an external-tab link (PDF, docs, etc.). */
export function classifySupportUrl(rawUrl: string): SupportMediaKind {
  const url = rawUrl.trim();
  const pathname = extractPathname(url);

  if (IMAGE_EXT_RE.test(pathname)) {
    return { type: 'image', src: url };
  }
  if (VIDEO_EXT_RE.test(pathname)) {
    return { type: 'video', src: url };
  }
  const yt = toYouTubeEmbed(url);
  if (yt) return { type: 'embed', src: yt };

  const vimeo = toVimeoEmbed(url);
  if (vimeo) return { type: 'embed', src: vimeo };

  return { type: 'link', href: url };
}

export function HelpSupportMedia({
  url,
  title,
}: {
  url: string;
  title: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [url]);

  const trimmed = url.trim();
  if (!trimmed || (!trimmed.startsWith('/') && !/^https?:\/\//i.test(trimmed))) {
    return null;
  }

  const media = classifySupportUrl(trimmed);

  if (media.type === 'image' && !imgFailed) {
    return (
      <div className="space-y-2">
        <div className="overflow-hidden rounded-xl border border-border/80 bg-muted/20 shadow-xs">
          <img
            src={media.src}
            alt={title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full max-h-80 object-contain bg-black/5"
          />
        </div>
      </div>
    );
  }

  if (media.type === 'video') {
    return (
      <div className="overflow-hidden rounded-xl border border-border/80 bg-black shadow-xs">
        <video controls preload="metadata" className="w-full max-h-80">
          <source src={media.src} />
        </video>
      </div>
    );
  }

  if (media.type === 'embed') {
    return (
      <div className="aspect-video w-full overflow-hidden rounded-xl border border-border/80 bg-black shadow-xs">
        <iframe
          src={media.src}
          title={title}
          className="h-full w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }

  const href = media.type === 'link' ? media.href : trimmed;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs font-semibold text-primary hover:bg-primary/15 transition-colors"
    >
      <FileText className="size-3.5" aria-hidden="true" />
      <span>فتح الملف / رابط الدعم</span>
      <ExternalLink className="size-3" aria-hidden="true" />
    </a>
  );
}
