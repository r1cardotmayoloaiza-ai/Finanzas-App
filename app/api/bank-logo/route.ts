import { NextRequest, NextResponse } from "next/server";

const FINANCE_GENRES = new Set(["Finance", "Finanzas", "Business", "Negocios"]);

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("q") || "";
  const query = raw.trim().slice(0, 60);
  if (!query || query.length < 2) {
    return new NextResponse(null, { status: 404 });
  }

  try {
    const api = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&country=co&entity=software&limit=5`;
    const res = await fetch(api, { next: { revalidate: 86400 } });
    if (!res.ok) return new NextResponse(null, { status: 404 });

    const data = (await res.json()) as {
      results?: { trackName?: string; primaryGenreName?: string; artworkUrl512?: string; artworkUrl100?: string }[];
    };
    const list = data.results || [];
    const hit =
      list.find((r) => FINANCE_GENRES.has(r.primaryGenreName || "")) ||
      list[0];

    const rawUrl = hit?.artworkUrl512 || hit?.artworkUrl100;
    if (!rawUrl || !FINANCE_GENRES.has(hit?.primaryGenreName || "")) {
      return new NextResponse(null, { status: 404 });
    }

    const iconUrl = rawUrl.replace(/512x512bb|100x100bb/, "256x256bb");
    const imgRes = await fetch(iconUrl, { next: { revalidate: 604800 } });
    if (!imgRes.ok) return new NextResponse(null, { status: 404 });

    const contentType = imgRes.headers.get("content-type") || "image/png";
    const buf = await imgRes.arrayBuffer();
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=604800, s-maxage=604800",
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
