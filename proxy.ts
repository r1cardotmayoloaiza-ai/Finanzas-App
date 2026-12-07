import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authEnvironment } from "./lib/auth-environment";

export async function proxy(request: NextRequest) {
  let config: ReturnType<typeof authEnvironment>;
  try { config = authEnvironment(); } catch { return NextResponse.redirect(new URL("/auth?error=acceso", request.url)); }
  const { url, key } = config;
  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, { cookies: {
    getAll: () => request.cookies.getAll(),
    setAll: (values) => { values.forEach(({name,value})=>request.cookies.set(name,value)); response = NextResponse.next({ request }); values.forEach(({name,value,options})=>response.cookies.set(name,value,options)); },
  }});
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return NextResponse.redirect(new URL("/auth?error=acceso", request.url));
  return response;
}
export const config = { matcher: ["/private/:path*"] };
