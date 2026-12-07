import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServer } from "../../../lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = request.nextUrl.searchParams.get("next") === "/auth/update-password" ? "/auth/update-password" : "/private";
  if (code) { try { const client = await createSupabaseServer(); const { error } = await client.auth.exchangeCodeForSession(code); if (!error) return NextResponse.redirect(new URL(next, request.url)); } catch { /* Fail closed. */ } }
  return NextResponse.redirect(new URL("/auth?error=acceso", request.url));
}
