import Image from "next/image";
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
      <Image
        src="/opsrecall-icon.png"
        alt=""
        width={36}
        height={36}
        className="h-9 w-9"
        priority
      />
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