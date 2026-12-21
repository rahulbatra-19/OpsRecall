import { formatOnboardedDate } from "@/lib/format";
import { WORKSPACE_ADMIN, WORKSPACE_MEMBER } from "@/lib/workspace-member";

interface MemberCardProps {
  documentCount: number;
}

export function MemberCard({ documentCount }: MemberCardProps) {
  return (
    <section className="rounded-2xl border border-border bg-surface-muted p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
        Onboarded member
      </p>
      <div className="mt-3 flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
          {WORKSPACE_MEMBER.avatarInitials}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">{WORKSPACE_MEMBER.name}</p>
          <p className="text-xs text-muted">{WORKSPACE_MEMBER.role}</p>
          <p className="mt-1 text-xs text-muted-soft">{WORKSPACE_MEMBER.team}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg border border-border bg-surface px-2.5 py-2">
          <dt className="text-muted-soft">Documents</dt>
          <dd className="mt-0.5 font-medium text-foreground">{documentCount}</dd>
        </div>
        <div className="rounded-lg border border-border bg-surface px-2.5 py-2">
          <dt className="text-muted-soft">Onboarded</dt>
          <dd className="mt-0.5 font-medium text-foreground">
            {formatOnboardedDate(WORKSPACE_MEMBER.onboardedAt)}
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-xs leading-5 text-muted">
        Managed by {WORKSPACE_ADMIN.name} · {WORKSPACE_ADMIN.role}. Uploads here shape what
        {` ${WORKSPACE_MEMBER.name.split(" ")[0]} `}
        can ask in chat.
      </p>
    </section>
  );
}