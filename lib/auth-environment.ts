/** Server-side environment selection. Production is opt-in and fails closed. */
export function authEnvironment() {
  const production = process.env.VERCEL_ENV === "production" && process.env.FINANZA_PRODUCTION_READY === "true";
  if (process.env.VERCEL_ENV === "production" && !production) throw new Error("Producción no está habilitada");
  const ref = production ? process.env.SUPABASE_PROD_PROJECT_REF : process.env.SUPABASE_DEV_PROJECT_REF;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!ref || !url || !key || url !== `https://${ref}.supabase.co`) throw new Error("Configuración de autenticación no válida");
  if (production && (ref !== "tuyaiymnhzmylanbkaqq" || ref === process.env.SUPABASE_DEV_PROJECT_REF)) throw new Error("Proyecto de producción no válido");
  return { production, url, key };
}

export function authCallbackOrigin() {
  const { production } = authEnvironment();
  const origin = process.env.NEXT_PUBLIC_APP_URL;
  const preview = "https://finanzas-app-git-fase-4df0d5-r1cardotmayoloaiza-3962s-projects.vercel.app";
  const allowed = production ? origin === "https://finanzas-app-olive-six.vercel.app" : Boolean(origin && (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || (process.env.VERCEL_ENV === "preview" && origin === preview)));
  if (!origin || !allowed) throw new Error("URL de autenticación no permitida");
  return origin;
}

/** Google only becomes available for the explicitly configured environment. */
export function googleAuthEnabled() {
  try {
    const { production } = authEnvironment();
    authCallbackOrigin();
    return production
      ? process.env.ENABLE_GOOGLE_AUTH_PROD === "true"
      : process.env.ENABLE_GOOGLE_AUTH_DEV === "true";
  } catch {
    return false;
  }
}
