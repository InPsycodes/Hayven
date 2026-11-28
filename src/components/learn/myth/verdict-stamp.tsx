import { cn } from "@/lib/utils";
import { VERDICTS, type Verdict } from "@/lib/learning/taxonomy";

/**
 * Colour per verdict, on the care-theme ground. Every pairing is dark text on
 * a mid-tone fill (4.5:1 or better), and each verdict also has its own
 * symbol, so they read apart without colour.
 */
export const VERDICT_STYLE: Record<Verdict, { fill: string; path: string }> = {
  true: { fill: "#97a578", path: "M5 12l5 5 9-10" },
  false: { fill: "#e0705a", path: "M6 6l12 12M18 6L6 18" },
  misleading: { fill: "#cf9450", path: "M4 14c3-5 5 1 8-3s5 2 8-3" },
  unsupported: { fill: "#9d917c", path: "M9 9a3 3 0 1 1 4 2.8c-.7.3-1 .9-1 1.7M12 17.5v.5" },
  depends: { fill: "#8fb3b0", path: "M4 8h13l-3-3M20 16H7l3 3" },
};

export function verdictLabel(v: Verdict): string {
  return VERDICTS.find((x) => x.value === v)!.label;
}

export function VerdictStamp({ verdict, size = "md", tilt = true }: { verdict: Verdict; size?: "sm" | "md" | "lg"; tilt?: boolean }) {
  const style = VERDICT_STYLE[verdict];
  const dims = { sm: "text-[13px] px-2.5 py-1 gap-1.5 rounded-lg", md: "text-base px-3.5 py-1.5 gap-2 rounded-xl", lg: "text-3xl md:text-4xl px-5 py-2.5 gap-3 rounded-2xl" }[size];
  const icon = { sm: 13, md: 16, lg: 30 }[size];
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center font-[family-name:var(--font-myth)] font-extrabold tracking-[0.05em] text-care-bg",
        size !== "sm" && "border-2 border-care-bg outline-2 outline-offset-0",
        tilt && "-rotate-3",
        dims
      )}
      style={{ background: style.fill, outlineColor: style.fill }}
    >
      <svg aria-hidden width={icon} height={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
        <path d={style.path} />
      </svg>
      {verdictLabel(verdict)}
    </span>
  );
}
