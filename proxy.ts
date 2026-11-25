import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const ref = process.env.SUPABASE_DEV_PROJECT_REF;
  if (!url || !key || !ref || url !== `https://${ref}.supabase.co`) return NextResponse.redirect(new URL("/auth?error=acceso", request.url));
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
