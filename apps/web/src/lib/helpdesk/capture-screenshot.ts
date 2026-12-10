import { domToJpeg } from 'modern-screenshot';

const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_MAX_SIDE = 1920;
/** Well under the API upload limit (10 MB): a bigger image is dropped, never the report. */
const DEFAULT_MAX_BYTES = 8_000_000;

export interface CaptureOptions {
  timeoutMs?: number;
  maxSide?: number;
  maxBytes?: number;
  /**
   * Leave out open Radix dialogs/overlays (portalled as direct children of <body> with
   * data-state="open"), so a recapture shows the page, not the report dialog over it.
   */
  excludeOpenDialogs?: boolean;
}

function isOpenPortalledLayer(node: Node): boolean {
  return (
    node instanceof Element &&
    node.parentElement === document.body &&
    node.getAttribute('data-state') === 'open'
  );
}

export async function captureScreenshot(opts?: CaptureOptions): Promise<Blob | null> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;

  const timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxSide = opts?.maxSide ?? DEFAULT_MAX_SIDE;
  const maxBytes = opts?.maxBytes ?? DEFAULT_MAX_BYTES;
  // The whole document is rendered, not just the viewport: size the scale on its full extent.
  const root = document.documentElement;
  const width = Math.max(root.scrollWidth, window.innerWidth || 1);
  const height = Math.max(root.scrollHeight, window.innerHeight || 1);
  const dpr = window.devicePixelRatio || 1;
  const scale = Math.min(dpr, maxSide / Math.max(width, height));

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const capturePromise = domToJpeg(root, {
      quality: 0.8,
      scale,
      filter: opts?.excludeOpenDialogs ? (node: Node) => !isOpenPortalledLayer(node) : null,
    });
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('screenshot timeout')), timeoutMs);
    });
    const dataUrl = await Promise.race([capturePromise, timeoutPromise]);
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    return blob.size > maxBytes ? null : blob;
  } catch {
    return null;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
