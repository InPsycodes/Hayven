"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconLayoutDashboard, IconUsers, IconStethoscope } from "@tabler/icons-react";

import { Icon } from "@/components/ui/icon";
import { BrandMark } from "@/components/shared/brand-mark";
import { LogoutButton } from "@/components/shared/logout-button";
import { SupervisorBottomNav } from "@/components/layout/supervisor-bottom-nav";
import { cn } from "@/lib/utils";
import { initialsFromName } from "@/data/format";

/** Navigation for a clinic owner's pages (/clinic/[clinicId]/*). */
export function ClinicSidebar({
  clinicId,
  clinicName,
  userName,
  isTherapist,
  otherClinics,
}: {
  clinicId: string;
  clinicName: string;
  userName: string;
  /** A therapist who owns the clinic keeps a link back to their own practice. */
  isTherapist: boolean;
  /** Other clinics this person owns, to switch between. */
  otherClinics: { id: string; name: string }[];
}) {
  const pathname = usePathname();
  const base = `/clinic/${clinicId}`;
  const items = [
    { label: "Overview", href: base, icon: IconLayoutDashboard, exact: true },
    { label: "Staff", href: `${base}/staff`, icon: IconUsers, exact: false },
    ...(isTherapist ? [{ label: "My practice", href: "/therapist", icon: IconStethoscope, exact: false }] : []),
  ];

  return (
    <>
      <SupervisorBottomNav items={items.map(({ label, href, icon }) => ({ label, href, icon }))} />
      <aside className="hidden w-56 shrink-0 flex-col justify-between gap-6 border-r border-care-line/60 bg-care-bg px-4 py-5 text-care-ink md:flex">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-1 px-2">
            <BrandMark />
            <span className="truncate text-[13px] text-care-ink-soft">{clinicName}</span>
          </div>
          <nav aria-label="Clinic" className="flex flex-col gap-0.5">
            {items.map((item) => {
              const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition-colors",
                    active ? "bg-care-accent/15 font-medium text-care-ink" : "text-care-ink-soft hover:bg-care-surface"
                  )}
                >
                  <Icon icon={item.icon} size="sm" className="shrink-0 opacity-90" />
                  <span className="flex-1">{item.label}</span>
                </Link>
              );
            })}
          </nav>
          {otherClinics.length > 0 && (
            <div className="flex flex-col gap-1 px-2">
              <span className="text-[11px] text-care-ink-faint">Your other clinics</span>
              {otherClinics.map((c) => (
                <Link key={c.id} href={`/clinic/${c.id}`} className="truncate text-[13px] text-care-ink-soft hover:text-care-ink">
                  {c.name}
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="rounded-xl border border-care-line/60 bg-care-surface p-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-care-accent/15 text-[10px] font-bold text-care-accent-bright">
              {initialsFromName(userName)}
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-xs font-medium text-care-ink">{userName}</span>
              <span className="text-[11px] text-care-ink-faint">Clinic owner</span>
            </div>
          </div>
          <div className="mt-2.5 border-t border-care-line/60 pt-2.5">
            <LogoutButton className="text-care-ink-faint hover:text-care-ink" />
          </div>
        </div>
      </aside>
    </>
  );
}
