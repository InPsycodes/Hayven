"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { IconBrandWhatsapp, IconCopy, IconDownload } from "@tabler/icons-react";

import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate } from "@/data/format";
import {
  saveTherapistWaitlistNotes,
  sendTherapistInvite,
  setTherapistWaitlistStatus,
} from "@/lib/therapist-waitlist/actions";
import {
  formatPhone,
  labelFor,
  PROFESSIONS,
  SESSION_MODES,
  WAITLIST_BODIES,
  WAITLIST_STATUSES,
  whatsappLink,
  YEARS,
  type WaitlistStatus,
} from "@/lib/therapist-waitlist/options";
import type { WaitlistEntry } from "@/lib/therapist-waitlist/queries";
import { cn } from "@/lib/utils";

type Filter = WaitlistStatus | "applied" | "all";

const TONE: Record<WaitlistStatus | "applied", "rust" | "amber" | "grey" | "sage"> = {
  new: "rust",
  contacted: "amber",
  invited: "grey",
  not_now: "grey",
  applied: "sage",
};

function stageOf(e: WaitlistEntry): WaitlistStatus | "applied" {
  return e.applied ? "applied" : e.status;
}

export function TherapistWaitlistTable({ entries, joinUrl }: { entries: WaitlistEntry[]; joinUrl: string }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: entries.length };
    for (const e of entries) c[stageOf(e)] = (c[stageOf(e)] ?? 0) + 1;
    return c;
  }, [entries]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (filter !== "all" && stageOf(e) !== filter) return false;
      if (!q) return true;
      return [e.fullName, e.email, e.state, formatPhone(e.phone)].some((s) => s.toLowerCase().includes(q));
    });
  }, [entries, filter, query]);

  const filters: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    ...WAITLIST_STATUSES.map((s) => ({ key: s.value as Filter, label: s.label })),
    { key: "applied", label: "Applied" },
  ];

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy the join link:", joinUrl);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={copyLink}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-white px-4 text-sm font-medium text-charcoal transition-transform active:scale-[0.97]"
        >
          <IconCopy size={16} stroke={2} aria-hidden />
          {copied ? "Copied" : "Copy join link"}
        </button>
        <a
          href="/admin/therapist-waitlist/export"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-white px-4 text-sm font-medium text-charcoal transition-transform active:scale-[0.97]"
        >
          <IconDownload size={16} stroke={2} aria-hidden />
          Download CSV
        </a>
        <span className="self-center text-xs text-muted-foreground">{joinUrl}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "h-9 rounded-full border px-3.5 text-sm font-medium transition-colors",
              filter === f.key
                ? "border-charcoal bg-charcoal text-canvas-white"
                : "border-border bg-white text-charcoal hover:border-charcoal/40"
            )}
          >
            {f.label} <span className="opacity-60">{counts[f.key] ?? 0}</span>
          </button>
        ))}
        <label htmlFor="wl-search" className="sr-only">
          Search the waiting list
        </label>
        <input
          id="wl-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, email, phone or state"
          className="h-9 w-full rounded-full border border-border bg-white px-4 text-sm sm:ml-auto sm:w-72"
        />
      </div>

      {entries.length === 0 ? (
        <div className="rounded-lg bg-white p-6 text-sm text-muted-foreground">
          Nobody on the list yet. Send therapists the join link above.
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-lg bg-white p-6 text-sm text-muted-foreground">Nobody matches that.</div>
      ) : (
        <div className="flex flex-col divide-y divide-border overflow-hidden rounded-lg bg-white">
          {visible.map((e) => (
            <WaitlistRow key={e.id} entry={e} />
          ))}
        </div>
      )}
    </div>
  );
}

function WaitlistRow({ entry }: { entry: WaitlistEntry }) {
  const [status, setStatus] = useState<WaitlistStatus>(entry.status);
  const [notes, setNotes] = useState(entry.notes ?? "");
  const [savedNotes, setSavedNotes] = useState(entry.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const stage = entry.applied ? "applied" : status;
  const body = WAITLIST_BODIES.find((b) => b.value === entry.professionalBody)?.short ?? entry.professionalBody;
  const firstName = entry.fullName.split(" ")[0];

  function changeStatus(next: WaitlistStatus) {
    if (next === status) return;
    const prev = status;
    setStatus(next);
    setError(null);
    startTransition(async () => {
      const result = await setTherapistWaitlistStatus(entry.id, next);
      if (!result.ok) {
        setStatus(prev);
        setError(result.error);
      }
    });
  }

  function invite() {
    const verb = status === "invited" ? "Resend" : "Send";
    if (!window.confirm(`${verb} the invite email to ${entry.email}?`)) return;
    setError(null);
    startTransition(async () => {
      const result = await sendTherapistInvite(entry.id);
      if (result.ok) setStatus("invited");
      else setError(result.error);
    });
  }

  function saveNotes() {
    if (notes === savedNotes) return;
    setError(null);
    startTransition(async () => {
      const result = await saveTherapistWaitlistNotes(entry.id, notes);
      if (result.ok) setSavedNotes(notes);
      else setError(result.error);
    });
  }

  return (
    <div className="grid gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-6">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-charcoal">{entry.fullName}</p>
          <StatusBadge tone={TONE[stage]}>
            {stage === "applied"
              ? "Applied"
              : stage === "invited" && entry.invitedAt
                ? `Invited ${formatDate(entry.invitedAt)}`
                : labelFor(WAITLIST_STATUSES, stage)}
          </StatusBadge>
        </div>
        <p className="mt-0.5 truncate text-sm text-muted-foreground">
          <a href={`mailto:${entry.email}`} className="hover:text-charcoal">
            {entry.email}
          </a>{" "}
          · {formatPhone(entry.phone)}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Joined {formatDate(entry.createdAt)}
          {entry.referredBy ? ` · Heard via ${entry.referredBy}` : ""}
        </p>
      </div>

      <div className="min-w-0 text-sm">
        <p className="text-charcoal">{labelFor(PROFESSIONS, entry.profession)}</p>
        <p className="text-muted-foreground">
          {body} · {labelFor(YEARS, entry.yearsInPractice)} · {entry.state} ·{" "}
          {labelFor(SESSION_MODES, entry.sessionMode)}
        </p>
        <label htmlFor={`notes-${entry.id}`} className="sr-only">
          Notes on {entry.fullName}
        </label>
        <textarea
          id={`notes-${entry.id}`}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={saveNotes}
          rows={notes ? 2 : 1}
          maxLength={2000}
          placeholder="Add a note (saves when you click away)"
          className="mt-2 w-full resize-y rounded-md border border-border bg-offwhite/40 px-2.5 py-1.5 text-sm"
        />
      </div>

      <div className="flex flex-col gap-2 lg:items-end">
        <div className="flex flex-wrap gap-2 lg:justify-end">
          <a
            href={whatsappLink(entry.phone, `Hello ${firstName}, this is the Hayven team.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3 text-sm font-medium text-charcoal hover:bg-offwhite/50"
          >
            <IconBrandWhatsapp size={16} stroke={2} aria-hidden />
            WhatsApp
          </a>
          {entry.applied ? (
            entry.applied.verificationHref ? (
              <Link
                href={entry.applied.verificationHref}
                className="inline-flex h-9 items-center rounded-full bg-charcoal px-3.5 text-sm font-medium text-canvas-white"
              >
                Open verification
              </Link>
            ) : (
              <span className="self-center text-xs text-muted-foreground">Account made, credentials not sent yet</span>
            )
          ) : status === "new" ? (
            <button
              type="button"
              disabled={isPending}
              onClick={() => changeStatus("contacted")}
              className="h-9 rounded-full border border-border px-3.5 text-sm font-medium text-charcoal hover:bg-offwhite/50 disabled:opacity-60"
            >
              Mark contacted
            </button>
          ) : status === "not_now" ? null : (
            <button
              type="button"
              disabled={isPending}
              onClick={invite}
              className="h-9 rounded-full bg-terracotta px-3.5 text-sm font-semibold text-canvas-white hover:bg-rust-dark disabled:opacity-60"
            >
              {isPending ? "Sending..." : status === "invited" ? "Resend invite" : "Send invite"}
            </button>
          )}
        </div>
        {!entry.applied && (
          <div className="flex items-center gap-2">
            <label htmlFor={`status-${entry.id}`} className="text-xs text-muted-foreground">
              Status
            </label>
            <select
              id={`status-${entry.id}`}
              value={status}
              disabled={isPending}
              onChange={(e) => changeStatus(e.target.value as WaitlistStatus)}
              className="h-8 rounded-md border border-border bg-white px-2 text-sm"
            >
              {WAITLIST_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        )}
        {error && <p className="text-xs text-error-text">{error}</p>}
      </div>
    </div>
  );
}
