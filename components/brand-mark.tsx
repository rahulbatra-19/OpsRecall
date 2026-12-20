import Link from "next/link";

interface BrandMarkProps {
  href?: string;
  subtitle?: string;
  compact?: boolean;
}

export function BrandMark({
  href = "/",
  subtitle,
  compact = false,
}: BrandMarkProps) {
  const content = (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-sm font-semibold text-accent-foreground shadow-panel ring-1 ring-accent/20">
        OR
      </div>
      <div>
        <p className="text-sm font-semibold tracking-tight text-foreground">
          OpsRecall
        </p>
        {subtitle && !compact ? (
          <p className="hidden text-xs text-muted sm:block">{subtitle}</p>
        ) : null}
      </div>
    </div>
  );

  if (!href) {
    return content;
  }

  return (
    <Link href={href} className="rounded-lg outline-offset-4 hover:opacity-90">
      {content}
    </Link>
  );
}