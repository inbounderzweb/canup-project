"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Field, inputCls, button } from "./ui";
import { youtubeId, youtubeThumbnail, youtubeWatchUrl } from "@/lib/youtube";

/**
 * Product video (admin): a YouTube link, previewed as the visitor will see it, plus the QR code the product page shows.
 * The QR opens the video on a phone; "Download QR" saves it as a PNG for brochures, packaging or the machine itself.
 */
export function ProductVideoField({ value, onChange, disabled, error, productName }: { value: string; onChange: (v: string) => void; disabled?: boolean; error?: string; productName: string }) {
  const id = value.trim() ? youtubeId(value) : null;
  const watch = id ? youtubeWatchUrl(id) : null;
  const [qr, setQr] = useState<{ for: string; url: string } | null>(null);

  useEffect(() => {
    if (!watch) return;
    let live = true;
    QRCode.toDataURL(watch, { width: 640, margin: 2, errorCorrectionLevel: "M" }).then((url) => { if (live) setQr({ for: watch, url }); }).catch(() => {});
    return () => { live = false; };
  }, [watch]);
  const qrUrl = qr && qr.for === watch ? qr.url : null;

  const bad = value.trim() !== "" && !id;
  return (
    <div className="space-y-4">
      <Field label="YouTube video link" htmlFor="video" error={error ?? (bad ? "That doesn't look like a YouTube link. Use one like https://www.youtube.com/watch?v=… or https://youtu.be/…" : undefined)}
        hint="Paste the link of a video showing this machine. Leave empty for no video.">
        <input id="video" type="url" inputMode="url" placeholder="https://www.youtube.com/watch?v=…" value={value} disabled={disabled} maxLength={300}
          className={inputCls} onChange={(e) => onChange(e.target.value)} />
      </Field>

      {id && watch && (
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <a href={watch} target="_blank" rel="noopener noreferrer" className="group relative block overflow-hidden rounded-lg border border-a-border bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own thumbnail, preview only */}
            <img src={youtubeThumbnail(id)} alt="Video thumbnail" className="aspect-video w-full object-cover opacity-90 transition group-hover:opacity-100" />
            <span className="absolute inset-0 grid place-items-center"><span className="grid h-12 w-12 place-items-center rounded-full bg-[#f63119] text-white shadow-lg">▶</span></span>
            <span className="absolute bottom-0 inset-x-0 bg-black/60 px-3 py-1.5 text-xs text-white">Opens on YouTube · this is how the product page shows it</span>
          </a>
          <div className="flex flex-col items-center gap-2 rounded-lg border border-a-border bg-white p-3 text-center">
            {qrUrl
              // eslint-disable-next-line @next/next/no-img-element -- generated data URL
              ? <img src={qrUrl} alt="QR code for the product video" width={150} height={150} className="h-[150px] w-[150px]" />
              : <div className="h-[150px] w-[150px] animate-pulse rounded bg-neutral-100" />}
            <p className="max-w-[160px] text-xs text-neutral-600">Scan to watch. Shown on the product page.</p>
            {qrUrl && (
              <a href={qrUrl} download={`${(productName || "product").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-video-qr.png`} className={button("secondary", "text-xs")}>Download QR</a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
