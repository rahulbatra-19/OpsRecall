"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";

interface SiteHeaderProps {
  subtitle?: string;
}

export function SiteHeader({ subtitle }: SiteHeaderProps) {
  const pathname = usePathname();
  const onWorkspace = pathname.startsWith("/workspace");

  return (
    <header className="sticky top-0 z-20 border-b border-border/80 bg-surface/80 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <BrandMark
          href="/"
          subtitle={subtitle ?? "Business knowledge search"}
        />

        <div className="flex items-center gap-2 sm:gap-3">
          <nav className="hidden items-center gap-1 sm:flex">
            <HeaderLink href="/" active={pathname === "/"}>
              Product
            </HeaderLink>
            <HeaderLink href="/workspace" active={onWorkspace}>
              Workspace
            </HeaderLink>
          </nav>
          <ThemeToggle />
          <Link
            href="/workspace"
            className="inline-flex items-center justify-center rounded-lg bg-accent px-3 py-2 text-xs font-medium text-accent-foreground hover:bg-accent-hover sm:text-sm"
          >
            Open app
          </Link>
        </div>
      </div>
    </header>
  );
}

function HeaderLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`rounded-lg px-3 py-2 text-sm font-medium ${
        active
          ? "bg-surface-muted text-foreground"
          : "text-muted hover:bg-surface-muted hover:text-foreground"
      }`}
    >
      {children}
    </Link>
  );
}