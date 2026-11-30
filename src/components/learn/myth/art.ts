/**
 * Series-page illustrations. Each is optional: while a slot is null the page
 * uses its typographic fallback instead of an empty frame. To add art, put a
 * WebP in public/images/myth/ and set the path and its alt text here.
 * Edition covers don't live here: they're each article's image_url.
 */
export const MYTH_ART: {
  hero: { src: string; alt: string } | null;
  closing: { src: string; alt: string } | null;
} = {
  hero: null,
  closing: null,
};
