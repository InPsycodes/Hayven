import type { MetadataRoute } from "next";

import { AGE_GROUPS } from "@/content/marketing/age-groups";
import { getRealLearningArticles } from "@/lib/learning/queries";
import { getRealVerifiedTherapists } from "@/lib/therapist/queries";
import { SITE_URL } from "@/lib/seo/metadata";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/who-we-serve`, changeFrequency: "monthly", priority: 0.8 },
    ...AGE_GROUPS.map((group) => ({
      url: `${SITE_URL}/who-we-serve/${group.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    { url: `${SITE_URL}/learn`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/search`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/needs-assessment`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/join`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/terms`, changeFrequency: "yearly", priority: 0.3 },
  ];

  const [parentArticles, therapistArticles] = await Promise.all([
    getRealLearningArticles("parent"),
    getRealLearningArticles("therapist"),
  ]);
  const articleRoutes: MetadataRoute.Sitemap = [...parentArticles, ...therapistArticles].map((article) => ({
    url: `${SITE_URL}/learn/${article.slug}`,
    changeFrequency: "monthly",
    priority: 0.6,
    ...(article.publishedAt ? { lastModified: new Date(article.publishedAt) } : {}),
  }));

  // Public, admin-verified therapist profiles -- each one is an individually
  // indexable page (see (marketing)/therapists/[id]/page.tsx and its Person
  // schema), so they belong in the sitemap the same as any other content
  // page. Empty today (no verified therapists yet); fills in on its own as
  // profiles get approved, no code change needed then.
  const verifiedTherapists = await getRealVerifiedTherapists();
  const therapistRoutes: MetadataRoute.Sitemap = verifiedTherapists.map((therapist) => ({
    url: `${SITE_URL}/therapists/${therapist.id}`,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...staticRoutes, ...articleRoutes, ...therapistRoutes];
}
