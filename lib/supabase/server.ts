import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { authEnvironment } from "../auth-environment";

export async function createSupabaseServer() {
  const { url, key } = authEnvironment();
  const store = await cookies();
  return createServerClient(url, key, { cookies: {
    getAll: () => store.getAll(),
    setAll: (values) => { try { values.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* Server Components cannot write cookies. */ } },
  } });
}
