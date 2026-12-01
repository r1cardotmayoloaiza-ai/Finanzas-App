"use server";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "../../lib/supabase/server";

function localAppUrl() {
  const origin = process.env.NEXT_PUBLIC_APP_URL;
  const preview = "https://finanzas-app-git-fase-4df0d5-r1cardotmayoloaiza-3962s-projects.vercel.app";
  if (!origin || (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) && !(process.env.VERCEL_ENV === "preview" && origin === preview))) throw new Error("URL de desarrollo no permitida");
  return origin;
}

export async function loginWithGoogle(form: FormData) {
  if (process.env.ENABLE_GOOGLE_AUTH_DEV !== "true" || form.get("test_conditions") !== "on" || form.get("test_privacy") !== "on") redirect("/auth?error=acceso");
  let oauthUrl: string | null = null;
  try {
    const client = await createSupabaseServer();
    const { data, error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${localAppUrl()}/auth/callback` } });
    if (!error) oauthUrl = data.url;
  } catch { /* Fail closed without exposing configuration. */ }
  if (!oauthUrl) redirect("/auth?error=acceso");
  redirect(oauthUrl);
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
  const first = String(form.get("first_name") || "").trim();
  const last = String(form.get("last_name") || "").trim();
  if (!email || password.length < 8 || password !== String(form.get("confirm_password") || "") || !first || first.length > 60 || !last || last.length > 60 || form.get("test_conditions") !== "on" || form.get("test_privacy") !== "on") redirect("/auth?error=registro");
  let success = false;
  try { const client = await createSupabaseServer(); const { error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: `${localAppUrl()}/auth/callback`, data: { first_name: first, last_name: last } } }); success = !error; } catch { /* Do not expose service details. */ }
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
