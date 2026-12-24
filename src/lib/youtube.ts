// YouTube links for product videos. Admins paste any common YouTube link; the product stores the plain watch URL,
// which is also what the product page's QR code opens.

const ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "www.youtube-nocookie.com", "youtube-nocookie.com"]);

/** The 11-character video id from a YouTube link (watch, youtu.be, shorts, embed, live), or null if it is not one. */
export function youtubeId(input: string): string | null {
  const raw = input.trim();
  if (ID.test(raw)) return raw;
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return null; }
  if (!HOSTS.has(u.hostname.toLowerCase())) return null;
  const parts = u.pathname.split("/").filter(Boolean);
  const id = u.hostname.endsWith("youtu.be") ? parts[0]
    : u.pathname === "/watch" ? u.searchParams.get("v")
    : ["shorts", "embed", "live", "v"].includes(parts[0] ?? "") ? parts[1]
    : null;
  return id && ID.test(id) ? id : null;
}

export const youtubeWatchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
/** Privacy-enhanced player: YouTube sets no cookies until the visitor plays the video. */
export const youtubeEmbedUrl = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`;
export const youtubeThumbnail = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
