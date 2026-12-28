import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { UserRole } from "@/data/types";

/**
 * Refreshes the Supabase session cookie (the whole point -- this is the only
 * place a rotated token gets written back, since a Server Component's
 * setAll is a no-op) and, when `resolveRole` is set, also looks up the
 * caller's app role for proxy.ts's route gate.
 */
export async function updateSupabaseSession(request: NextRequest, resolveRole = true, resolveClinicSupervisor = false) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          // @supabase/ssr's own default cookie options never include `secure`
          // (confirmed by reading the package source -- DEFAULT_COOKIE_OPTIONS
          // only sets path/sameSite/httpOnly/maxAge), so the session cookie
          // was shipping without the Secure attribute even in production,
          // confirmed via a live login. Guarded by NODE_ENV so it still works
          // over plain http://localhost in dev.
          //
          // httpOnly: true (AUD-06, external audit 2026-10-08) -- same
          // reasoning as src/lib/supabase/server.ts: nothing in the app
          // reads the session cookie client-side, so forcing this on only
          // closes off document.cookie access, it doesn't change behavior.
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, {
              ...options,
              secure: process.env.NODE_ENV === "production",
              httpOnly: true,
            })
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let role: UserRole | null = null;
  let isSupervisor = false;
  if (user && resolveRole) {
    const { data: profile } = await supabase
      .from("users")
      .select("role, is_supervisor")
      .eq("id", user.id)
      .single();
    role = (profile?.role as UserRole) ?? null;
    isSupervisor = profile?.is_supervisor === true;
    // A clinic owner can name a therapist as a supervisor (migration 0121);
    // same check as getSession (src/lib/auth/session.ts). Only looked up for
    // the /supervisor gate, so no other page pays for it.
    if (resolveClinicSupervisor && !isSupervisor && role === "therapist") {
      const { data, error } = await supabase
        .from("clinic_members")
        .select("id")
        .eq("user_id", user.id)
        .eq("status", "active")
        .eq("is_supervisor", true)
        .limit(1);
      isSupervisor = !error && (data?.length ?? 0) > 0;
    }
  }

  return { response, user, role, isSupervisor };
}
