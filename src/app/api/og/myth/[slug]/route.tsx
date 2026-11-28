import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { getRealLearningArticleBySlug } from "@/lib/learning/queries";
import { MYTH_FORMAT } from "@/lib/learning/taxonomy";
import { VERDICT_STYLE, verdictLabel } from "@/components/learn/myth/verdict-stamp";

const SIZE = { width: 1200, height: 630 };

/** Fonts are read once per server instance, from the files bundled in src/assets/fonts. */
const fonts = Promise.all([
  readFile(join(process.cwd(), "src/assets/fonts/bricolage-800.woff")),
  readFile(join(process.cwd(), "src/assets/fonts/inter-600.woff")),
]);

/**
 * The share image for a Myth Debugged edition: the link preview on WhatsApp,
 * Facebook and X, and the "Save the image" download. Drawn from the
 * edition's own title and verdict, so every edition gets one with no design
 * work. Only published editions with a verdict have one.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getRealLearningArticleBySlug(slug);
  if (!article || article.status !== "published" || article.format !== MYTH_FORMAT || !article.verdict) {
    return new Response("Not found", { status: 404 });
  }

  const [bricolage, inter] = await fonts;
  const style = VERDICT_STYLE[article.verdict];
  const title = article.title.length > 90 ? `${article.title.slice(0, 87)}…` : article.title;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#211a13",
          color: "#ede4d3",
          padding: "56px 64px",
          fontFamily: "Inter",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 34 }}>
            <span>MYTH&nbsp;</span>
            <span style={{ color: "#cf9450" }}>DEBUGGED.</span>
          </div>
          {article.edition ? (
            <span style={{ fontSize: 22, color: "#9d917c" }}>Edition {String(article.edition).padStart(2, "0")}</span>
          ) : null}
        </div>
        <div
          style={{
            display: "flex",
            background: "#ede4d3",
            color: "#211a13",
            borderRadius: "34px 34px 34px 8px",
            padding: "28px 36px",
            fontFamily: "Bricolage",
            fontSize: title.length > 55 ? 46 : 56,
            lineHeight: 1.05,
            maxWidth: 1000,
          }}
        >
          {title}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              background: style.fill,
              color: "#211a13",
              fontFamily: "Bricolage",
              fontSize: 44,
              letterSpacing: 2,
              padding: "10px 24px",
              borderRadius: 16,
              border: "4px solid #211a13",
              boxShadow: `0 0 0 4px ${style.fill}`,
              transform: "rotate(-4deg)",
            }}
          >
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#211a13" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d={style.path} />
            </svg>
            {verdictLabel(article.verdict)}
          </div>
          <span style={{ fontSize: 24, color: "#b8ac97" }}>hayven.com.ng/learn</span>
        </div>
      </div>
    ),
    {
      ...SIZE,
      fonts: [
        { name: "Bricolage", data: bricolage, weight: 800, style: "normal" },
        { name: "Inter", data: inter, weight: 600, style: "normal" },
      ],
      headers: { "Cache-Control": "public, max-age=600, s-maxage=3600" },
    }
  );
}
