"use server";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "../../lib/supabase/server";

function localAppUrl() {
  const origin = process.env.NEXT_PUBLIC_APP_URL;
  if (!origin || !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) throw new Error("URL local requerida");
  return origin;
}

export async function login(form: FormData) {
  const email = String(form.get("email") || "").trim();
  const password = String(form.get("password") || "");
  if (!email || !password) redirect("/auth?error=campos");
  let success = false;
  try { const client = await createSupabaseServer(); const { error } = await client.auth.signInWithPassword({ email, password }); success = !error; } catch { /* Keep configuration errors generic. */ }
  if (!success) redirect("/auth?error=acceso");
  redirect("/private");
}

export async function signup(form: FormData) {
  const email = String(form.get("email") || "").trim();
  const password = String(form.get("password") || "");
  if (!email || password.length < 8) redirect("/auth?error=registro");
  let success = false;
  try { const client = await createSupabaseServer(); const { error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: `${localAppUrl()}/auth/callback` } }); success = !error; } catch { /* Do not expose service details. */ }
  redirect(success ? "/auth?status=registro" : "/auth?error=registro");
}

export async function logout() {
  try { const client = await createSupabaseServer(); await client.auth.signOut(); } catch { /* Session may already have expired. */ }
  redirect("/auth");
}

export async function requestReset(form: FormData) {
  const email = String(form.get("email") || "").trim();
  if (!email) redirect("/auth?error=campos");
  try {
    const origin = localAppUrl();
    const client = await createSupabaseServer();
    await client.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=/auth/update-password` });
  } catch { redirect("/auth?error=acceso"); }
  redirect("/auth?status=recuperacion");
}

export async function updatePassword(form: FormData) {
  const password = String(form.get("password") || "");
  if (password.length < 8) redirect("/auth/update-password?error=1");
  let updated = false;
  try { const client = await createSupabaseServer(); const { error } = await client.auth.updateUser({ password }); updated = !error; } catch { /* Fail closed. */ }
  if (!updated) redirect("/auth/update-password?error=1");
  redirect("/auth?status=actualizada");
}
