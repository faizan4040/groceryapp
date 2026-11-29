/**
 * next/image loader.
 * - Cloudinary images are resized/compressed by Cloudinary's CDN (f_auto, q_auto, exact width),
 *   so our server never has to download the full-size original.
 * - Everything else (local /public files, Google avatars) is served as-is — with a custom
 *   loader Next's own /_next/image optimizer is switched off, so we must not point at it.
 */
type Args = { src: string; width: number; quality?: number }

export default function imageLoader({ src, width, quality }: Args) {
  if (src.startsWith('https://res.cloudinary.com/') && src.includes('/upload/')) {
    const q = quality ? `q_${quality}` : 'q_auto'
    // skip if the URL already carries a transformation right after /upload/
    if (/\/upload\/[a-z]_[^/]*\//.test(src)) return src
    return src.replace('/upload/', `/upload/f_auto,${q},w_${width},c_limit/`)
  }
  // width is part of the key next/image expects; a harmless query keeps each size distinct
  if (src.startsWith('/') && !src.startsWith('//')) return `${src}${src.includes('?') ? '&' : '?'}w=${width}`
  return src
}
