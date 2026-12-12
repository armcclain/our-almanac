/**
 * Downscale an uploaded cover before storing/sending it. Phone photos are 3–8 MB;
 * the packet card never shows more than ~600 px, so 1200 px on the long side is
 * plenty for retina screens and keeps each upload ~150–400 KB (Apps Script caps a
 * POST body at ~50 MB, and the sheet only stores the Drive URL).
 *
 * Artwork (PNG/SVG/WebP/GIF) stays PNG to keep transparency and crisp lines;
 * photos become JPEG at 0.85.
 */
export async function prepareCover(file: File, maxSide = 1200): Promise<{ dataUrl: string; mime: string }> {
  const src = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('Could not read that image'));
      i.src = src;
    });
    const w0 = img.naturalWidth || 1200, h0 = img.naturalHeight || 1600;
    const k = Math.min(1, maxSide / Math.max(w0, h0));
    const w = Math.round(w0 * k), h = Math.round(h0 * k);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const art = /png|svg|webp|gif/i.test(file.type);
    if (!art) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(img, 0, 0, w, h);
    const mime = art ? 'image/png' : 'image/jpeg';
    return { dataUrl: canvas.toDataURL(mime, 0.85), mime };
  } finally {
    URL.revokeObjectURL(src);
  }
}
