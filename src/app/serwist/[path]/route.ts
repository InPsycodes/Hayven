import { createSerwistRoute } from "@serwist/turbopack";

const revision = crypto.randomUUID();

/**
 * Leave public images out of the install-time precache. Precaching them made
 * every first visit download every photo on the site (85 files, about 7 MB)
 * in the background before the service worker could activate: a lot of
 * mobile data, and on a slow connection the install never finished. Images
 * are still cached at runtime, once a page that shows them is opened (the
 * default cache rules in sw.ts). Also drops Next's unused starter SVGs.
 * Covers both public/images and photos imported in code (built into
 * static/media, or static/immutable/media under Turbopack). Runs before Serwist's own transform, so public URLs still
 * start with "public/".
 */
const SKIP_PRECACHE = /^public\/(images\/|[^/]+\.(svg|txt)$)|\/static\/(immutable\/)?media\/.+\.(jpe?g|png|webp|avif|gif)$/;

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    additionalPrecacheEntries: [{ url: "/~offline", revision }],
    swSrc: "src/app/sw.ts",
    useNativeEsbuild: true,
    manifestTransforms: [
      async (entries) => ({
        manifest: entries.filter((entry) => !SKIP_PRECACHE.test(entry.url)),
        warnings: [],
      }),
    ],
  });
