"use client";

import { useState } from "react";
import { youtubeEmbedUrl, youtubeThumbnail, youtubeWatchUrl } from "@/lib/youtube";

/**
 * "See it in action" on the product page: the machine's YouTube video and a QR code that opens the same video.
 * The player is not loaded until the visitor presses play (only YouTube's thumbnail is fetched before that), and it
 * uses youtube-nocookie.com, so nothing from YouTube runs for visitors who never watch.
 */
export function ProductVideo({ videoId, qrSrc, productName }: { videoId: string; qrSrc: string; productName: string }) {
  const [playing, setPlaying] = useState(false);
  const watch = youtubeWatchUrl(videoId);
  return (
    <section aria-labelledby="video-title" className="mt-14 md:mt-20">
      <p className="eyebrow">Watch the machine</p>
      <h2 id="video-title" className="mt-2 font-heading text-[28px] leading-tight font-bold text-heading md:text-[36px]">See it in action</h2>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_300px] lg:gap-6">
        <div className="relative aspect-video overflow-hidden rounded-[10px] border border-line bg-black">
          {playing ? (
            <iframe src={youtubeEmbedUrl(videoId)} title={`${productName}: video`} className="absolute inset-0 h-full w-full" loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          ) : (
            <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 h-full w-full" aria-label={`Play video: ${productName}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's thumbnail, loaded straight from YouTube */}
              <img src={youtubeThumbnail(videoId)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-85 transition duration-500 group-hover:scale-[1.02] group-hover:opacity-100" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
              <span className="absolute inset-0 grid place-items-center">
                <span className="grid h-[72px] w-[72px] place-items-center rounded-full bg-accent text-snow shadow-[0_10px_30px_rgb(246_49_25/0.45)] transition-transform duration-300 group-hover:scale-110 md:h-20 md:w-20">
                  <svg viewBox="0 0 24 24" className="ml-1 h-8 w-8" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.53.85l10.2-6.5a1 1 0 0 0 0-1.7L9.53 4.65A1 1 0 0 0 8 5.5Z" /></svg>
                </span>
              </span>
              <span className="absolute bottom-4 left-4 text-left text-snow">
                <span className="block text-[12px] font-bold tracking-[0.2em] uppercase opacity-80">Video</span>
                <span className="block font-heading text-[18px] font-bold md:text-[22px]">{productName} at work</span>
              </span>
            </button>
          )}
        </div>

        <div className="flex flex-col items-center justify-center gap-4 rounded-[10px] border border-line bg-surface p-6 text-center">
          {/* The QR stays black on white in both themes, so every phone camera reads it. */}
          <div className="rounded-lg bg-snow p-3 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element -- generated QR code (data URL) */}
            <img src={qrSrc} alt={`QR code: watch the ${productName} video on YouTube`} width={176} height={176} className="h-44 w-44" />
          </div>
          <div>
            <p className="font-heading text-[18px] font-bold text-heading">Scan to watch</p>
            <p className="mt-1 text-[14px] text-body">Point your phone camera at the code to open the video.</p>
          </div>
          <a href={watch} target="_blank" rel="noopener noreferrer" className="link-underline text-[14px]">Open on YouTube</a>
        </div>
      </div>
    </section>
  );
}
