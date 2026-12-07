"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function StartRedirect({ url, publicKey }: { url: string; publicKey: string }) {
  const router = useRouter();

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (!url || !publicKey) {
          router.replace("/auth");
          return;
        }
        const supabase = createBrowserClient(url, publicKey);
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        router.replace(data.session ? "/private" : "/auth");
      } catch {
        if (active) router.replace("/auth");
      }
    })();
    return () => {
      active = false;
    };
  }, [router, url, publicKey]);

  return null;
}
