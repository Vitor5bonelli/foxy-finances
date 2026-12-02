import type { Settings } from '../../domain/types';

export const DEFAULT_LOGO_SRC = `${import.meta.env.BASE_URL}icons/icon.svg`;
export const MAX_LOGOS = 8;
const SPLASH_KEY = 'foxy-logo';

/** Image source of the selected logo (uploaded one, or the default fox). */
export function logoSrc(settings: Settings): string {
  const custom = settings.logos?.find((l) => l.id === settings.logoId);
  return custom?.dataUrl ?? DEFAULT_LOGO_SRC;
}

/** Remembers the selected logo so the static splash in index.html can show it before JS loads. */
export function rememberSplashLogo(settings: Settings): void {
  try {
    const custom = settings.logos?.find((l) => l.id === settings.logoId);
    if (custom) localStorage.setItem(SPLASH_KEY, custom.dataUrl);
    else localStorage.removeItem(SPLASH_KEY);
  } catch { /* storage full/unavailable: splash shows the default fox */ }
}

/** Reads an image file and returns it as a PNG data URL fitted inside size×size (keeps transparency). */
export async function imageFileToLogo(file: File, size = 256): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('invalid image'));
      el.src = url;
    });
    const scale = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas unavailable');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
