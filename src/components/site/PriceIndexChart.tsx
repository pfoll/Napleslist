import { buildPriceIndexChartSvg, shortJobLabel } from "@/lib/price-index";

type PriceIndexChartProps = {
  job: string;
  width?: number;
  height?: number;
  credit?: boolean;
  className?: string;
};

export function PriceIndexChart({
  job,
  width = 640,
  height = 360,
  credit = false,
  className,
}: PriceIndexChartProps) {
  const svg = buildPriceIndexChartSvg({ job, width, height, credit });
  return (
    <div
      className={className}
      role="img"
      aria-label={`Quarterly median declared value chart for ${shortJobLabel(job)}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
