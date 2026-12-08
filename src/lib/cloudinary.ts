/**
 * Small helpers for public Cloudinary delivery URLs. No API key or secret is used anywhere:
 * the media links are public, so the browser can load them directly.
 * Safe to import from both server and client components.
 */

const UPLOAD = "/upload/";

function isCloudinary(url: string) {
  return url.includes("res.cloudinary.com") && url.includes(UPLOAD);
}

/** Inserts a transformation (for example "w_800,f_auto,q_auto") into a Cloudinary URL. Other URLs pass through unchanged. */
export function cloudinaryUrl(url: string, transformation: string) {
  if (!url || !isCloudinary(url)) return url;
  const at = url.indexOf(UPLOAD) + UPLOAD.length;
  return `${url.slice(0, at)}${transformation}/${url.slice(at)}`;
}

/** Square, face-aware crop for the round profile picture. */
export function avatarUrl(url: string) {
  return cloudinaryUrl(url, "c_fill,g_face,w_256,h_256,f_auto,q_auto");
}

/** A still frame from a Cloudinary video, used as the cover for a video tile. */
export function videoPosterUrl(url: string, size: { w: number; h?: number } = { w: 480, h: 480 }) {
  const crop = size.h ? `c_fill,g_auto,w_${size.w},h_${size.h}` : `w_${size.w}`;
  const framed = cloudinaryUrl(url, `so_0,f_jpg,q_auto,${crop}`);
  return framed === url ? "" : framed.replace(/\.[a-z0-9]+(\?.*)?$/i, ".jpg");
}