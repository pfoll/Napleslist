import { NextResponse } from "next/server";
import {
  buildPriceIndexChartSvg,
  isPriceIndexDisplayJob,
} from "@/lib/price-index";

export function GET(request: Request) {
  const url = new URL(request.url);
  const raw = url.searchParams.get("job") ?? "ac_replacement";
  const job = isPriceIndexDisplayJob(raw) ? raw : "ac_replacement";
  const svg = buildPriceIndexChartSvg({
    job,
    width: 640,
    height: 360,
    credit: true,
  });

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "Content-Disposition": `inline; filename="naples-home-price-index-${job}.svg"`,
      "X-Robots-Tag": "noindex",
    },
  });
}
