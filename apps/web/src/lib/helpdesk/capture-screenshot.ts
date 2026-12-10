import { domToJpeg } from 'modern-screenshot';

const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_MAX_SIDE = 1920;

export async function captureScreenshot(opts?: {
  timeoutMs?: number;
  maxSide?: number;
}): Promise<Blob | null> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;

  const timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxSide = opts?.maxSide ?? DEFAULT_MAX_SIDE;
  const longest = Math.max(window.innerWidth || 1, window.innerHeight || 1);
  const dpr = window.devicePixelRatio || 1;
  const scale = Math.min(dpr, maxSide / longest);

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const capturePromise = domToJpeg(document.documentElement, {
      quality: 0.8,
      scale,
    });
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('screenshot timeout')), timeoutMs);
    });
    const dataUrl = await Promise.race([capturePromise, timeoutPromise]);
    const res = await fetch(dataUrl);
    return await res.blob();
  } catch {
    return null;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
