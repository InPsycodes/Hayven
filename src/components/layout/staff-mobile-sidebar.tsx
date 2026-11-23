"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { IconMenu2, IconX } from "@tabler/icons-react";
import type { IconProps } from "@tabler/icons-react";
import type { ComponentType } from "react";

import { Icon } from "@/components/ui/icon";
import { BrandMark } from "@/components/shared/brand-mark";
import { LogoutButton } from "@/components/shared/logout-button";
import { cn } from "@/lib/utils";
import { initialsFromName } from "@/data/format";

interface StaffNavItem {
  label: string;
  href: string;
  icon: ComponentType<IconProps>;
  active: boolean;
  count?: number;
  /** Optional section heading; shown above the first item of each group. */
  group?: string;
}

/**
 * Collapsed top bar + slide-out drawer used by AdminSidebar/SupervisorSidebar
 * below md. The full-height sidebar those components render is desktop-only
 * (hidden on mobile) -- without this, the whole nav list rendered inline at
 * the top of the page, above the actual content, on phones.
 * Portaled to document.body for the same reason as MobileNavMenu: nesting a
 * `fixed` overlay inside an ancestor with backdrop-filter/transform traps it
 * inside that ancestor's box instead of the viewport.
 */
export function StaffMobileSidebar({
  items,
  userName,
  roleLabel,
}: {
  items: StaffNavItem[];
  userName: string;
  roleLabel: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  // Lets the exit animation actually play: closing sets isClosing instead
  // of unmounting immediately, and onAnimationEnd is what actually flips
  // isOpen to false once the exit animation finishes.
  const [isClosing, setIsClosing] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  function close() {
    setIsClosing(true);
  }

  function handleAnimationEnd() {
    if (isClosing) {
      setIsOpen(false);
      setIsClosing(false);
    }
  }

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const triggerEl = triggerRef.current;

    const panel = panelRef.current;
    const focusable = panel?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
    const first = focusable?.[0];
    const last = focusable?.[focusable.length - 1];
    first?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        close();
        return;
      }
      if (e.key === "Tab" && focusable && focusable.length > 0) {
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    }

    function handleResize() {
      if (window.innerWidth >= 768) close();
    }

    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
      triggerEl?.focus();
    };
  }, [isOpen]);

  return (
    <div
      className="flex items-center justify-between px-4 py-4 md:hidden"
      style={{ background: "linear-gradient(184deg, var(--terracotta), var(--rust-dark) 78%)" }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls="staff-mobile-sidebar-panel"
        aria-label={isOpen ? "Close menu" : "Open menu"}
        onClick={() => setIsOpen((v) => !v)}
        className="-ml-2 flex size-11 items-center justify-center text-canvas-white/90 transition-colors hover:text-canvas-white"
      >
        {isOpen ? <IconX size={22} stroke={1.75} /> : <IconMenu2 size={22} stroke={1.75} />}
      </button>
      <BrandMark />

      {(isOpen || isClosing) &&
        createPortal(
          <div className="fixed inset-0 z-[60] md:hidden">
            <div
              aria-hidden
              onClick={close}
              onAnimationEnd={handleAnimationEnd}
              className={cn(
                "absolute inset-0 bg-charcoal/40 backdrop-blur-sm",
                !isClosing &&
                  "motion-safe:animate-in motion-safe:fade-in motion-safe:duration-[250ms] motion-reduce:animate-in motion-reduce:fade-in motion-reduce:duration-[250ms]",
                isClosing &&
                  "motion-safe:animate-out motion-safe:fade-out motion-safe:duration-[200ms] motion-reduce:animate-out motion-reduce:fade-out motion-reduce:duration-[200ms]"
              )}
            />
            <div
              id="staff-mobile-sidebar-panel"
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              onAnimationEnd={handleAnimationEnd}
              className={cn(
                "absolute inset-y-0 left-0 flex w-[82%] max-w-sm flex-col justify-between px-4 py-8 shadow-[inset_-1px_0_0_rgba(255,255,255,0.25),8px_0_40px_-14px_rgba(26,18,12,0.45)] backdrop-blur-2xl backdrop-saturate-150",
                !isClosing &&
                  "motion-safe:animate-in motion-safe:slide-in-from-left-full motion-safe:duration-[280ms] motion-safe:ease-out motion-reduce:animate-in motion-reduce:fade-in motion-reduce:duration-[250ms]",
                isClosing &&
                  "motion-safe:animate-out motion-safe:slide-out-to-left-full motion-safe:duration-[220ms] motion-safe:ease-in motion-reduce:animate-out motion-reduce:fade-out motion-reduce:duration-[200ms]"
              )}
              style={{
                background:
                  "linear-gradient(184deg, rgba(156,89,52,0.92) 0%, rgba(124,69,39,0.9) 78%)",
              }}
            >
              {/* The page behind is scroll-locked, so the link list scrolls
                  itself: 18 admin links outgrow a phone screen. */}
              <div className="flex min-h-0 flex-1 flex-col gap-8">
                <div className="flex shrink-0 items-center justify-between">
                  <BrandMark />
                  <button
                    type="button"
                    aria-label="Close menu"
                    onClick={close}
                    className="flex size-11 items-center justify-center text-canvas-white/90"
                  >
                    <IconX size={22} stroke={1.75} />
                  </button>
                </div>
                <nav className="-mx-1 flex min-h-0 flex-col gap-1 overflow-y-auto overscroll-contain px-1">
                  {items.map((item, i) => (
                    <div key={item.href} className="flex flex-col">
                    {item.group && (i === 0 || items[i - 1].group !== item.group) && (
                      <span className={cn("label-micro px-3 pb-1 text-canvas-white/60", i > 0 && "mt-3")}>{item.group}</span>
                    )}
                    <Link
                      href={item.href}
                      onClick={close}
                      className={cn(
                        "flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] transition-colors",
                        item.active
                          ? "bg-canvas-white font-semibold text-rust-dark"
                          : "text-canvas-white/85 hover:bg-white/10"
                      )}
                    >
                      <Icon icon={item.icon} size="sm" className="shrink-0 opacity-90" />
                      <span className="flex-1">{item.label}</span>
                      {!!item.count && (
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.5 text-[11px] font-semibold",
                            item.active ? "bg-terracotta/10 text-rust-dark" : "bg-white/20 text-canvas-white"
                          )}
                        >
                          {item.count}
                        </span>
                      )}
                    </Link>
                    </div>
                  ))}
                </nav>
              </div>
              <div className="mt-4 flex shrink-0 flex-col gap-3 border-t border-white/20 pt-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-canvas-white text-xs font-semibold text-rust-dark">
                    {initialsFromName(userName)}
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-xs font-medium text-canvas-white">{userName}</span>
                    <span className="label-micro text-canvas-white/70">{roleLabel}</span>
                  </div>
                </div>
                <LogoutButton className="text-canvas-white/70 hover:text-canvas-white" />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
