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
  hero: {
    src: "/images/myth/hero.webp",
    alt: "A grandmother in a gele gives advice while a young mother listens, unconvinced, with her toddler on the mat between them.",
  },
  closing: {
    src: "/images/myth/closing.webp",
    alt: "A family of five laughing together over a picture book on a big floor cushion.",
  },
};
