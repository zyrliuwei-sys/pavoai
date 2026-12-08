import { useState } from 'react';
import { Download, Loader2, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';

export interface WatermarkDownloadLabels {
  title: string;
  description: string;
  badge: string;
  free: string;
  freeHint: string;
  upgrade: string;
  upgradeHint: string;
  failed: string;
  close: string;
}

/**
 * Burns a watermark into an image and returns it as a PNG blob. The image
 * must be same-origin (the free preview is served from /api/works/...), or
 * the canvas is tainted and export fails.
 */
export async function watermarkImage(src: string, text: string) {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  await img.decode();

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(img, 0, 0, w, h);

  const short = Math.min(w, h);

  // Diagonal tiled marks across the whole image, so cropping a corner does
  // not remove them.
  const tileSize = Math.max(14, Math.round(short / 22));
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-Math.PI / 6);
  ctx.font = `600 ${tileSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = Math.max(1, tileSize / 16);
  const stepX = ctx.measureText(text).width + tileSize * 3;
  const stepY = tileSize * 4.5;
  const reach = Math.hypot(w, h);
  for (let y = -reach; y <= reach; y += stepY) {
    const offset = (Math.round(y / stepY) % 2) * (stepX / 2);
    for (let x = -reach; x <= reach; x += stepX) {
      ctx.strokeText(text, x + offset, y);
      ctx.fillText(text, x + offset, y);
    }
  }
  ctx.restore();

  // Solid brand badge in the bottom-right corner.
  const badgeSize = Math.max(14, Math.round(short / 28));
  ctx.font = `700 ${badgeSize}px system-ui, -apple-system, sans-serif`;
  const padX = badgeSize * 0.8;
  const padY = badgeSize * 0.5;
  const bw = ctx.measureText(text).width + padX * 2;
  const bh = badgeSize + padY * 2;
  const margin = Math.round(short / 40);
  const bx = w - bw - margin;
  const by = h - bh - margin;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, bh / 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + bw / 2, by + bh / 2);

  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Export failed'))),
      'image/png'
    )
  );
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Offered when a free preview image is downloaded: keep it free with a
 * watermark, or pay for a watermark-free result.
 */
export function WatermarkDownloadDialog({
  open,
  onOpenChange,
  imageUrl,
  watermarkText,
  filename,
  labels,
  onUpgrade,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  imageUrl: string;
  watermarkText: string;
  filename: string;
  labels: WatermarkDownloadLabels;
  onUpgrade: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const downloadFree = async () => {
    setBusy(true);
    try {
      saveBlob(await watermarkImage(imageUrl, watermarkText), filename);
      onOpenChange(false);
    } catch {
      toast.error(labels.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[360px] gap-0 overflow-hidden p-3 sm:max-w-[360px]"
      >
        <div className="relative overflow-hidden rounded-xl bg-black">
          <img
            src={imageUrl}
            alt=""
            className="aspect-[16/9] w-full object-cover"
          />
          <DialogClose
            aria-label={labels.close}
            className="absolute top-2 right-2 inline-flex size-8 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition-colors hover:bg-black/80"
          >
            <X size={15} aria-hidden />
          </DialogClose>
          <span className="absolute right-2 bottom-2 rounded-full border border-white/25 bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
            {labels.badge}
          </span>
        </div>
        <div className="px-2 pt-4 pb-2">
          <DialogTitle className="text-lg font-semibold">
            {labels.title}
          </DialogTitle>
          <DialogDescription className="mt-1.5 text-sm leading-relaxed">
            {labels.description}
          </DialogDescription>
          <div className="mt-4 grid gap-2">
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onUpgrade();
              }}
              className="bg-foreground text-background inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-opacity hover:opacity-90"
            >
              <Sparkles size={15} aria-hidden />
              {labels.upgrade}
            </button>
            <p className="text-muted-foreground text-center text-xs">
              {labels.upgradeHint}
            </p>
            <button
              type="button"
              onClick={downloadFree}
              disabled={busy}
              className="border-border hover:bg-muted mt-1 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors disabled:opacity-60"
            >
              {busy ? (
                <Loader2 size={15} className="animate-spin" aria-hidden />
              ) : (
                <Download size={15} aria-hidden />
              )}
              {labels.free}
            </button>
            <p className="text-muted-foreground text-center text-xs">
              {labels.freeHint}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
