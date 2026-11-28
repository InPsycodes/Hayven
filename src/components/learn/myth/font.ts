import { Bricolage_Grotesque } from "next/font/google";

/**
 * Myth Debugged's display face. Loaded only by the series' own components,
 * so the rest of the site doesn't download it; exposed as --font-myth.
 */
export const mythFont = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-myth",
  display: "swap",
});
