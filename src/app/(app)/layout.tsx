"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { WorklistPanel, type WorklistItem, type WorklistMetrics } from "@/components/layout/worklist-panel";
import { api } from "@/lib/client-api";
import { companyStatusLabels } from "@/lib/labels";
import { fullName } from "@/lib/utils";
import type { CompanyStatus, Priority } from "@prisma/client";

type Session = {
  id: string;
  email: string;
  name: string;
  role?: string;
  avatarUrl?: string | null;
};

type CompanyRow = {
  id: string;
  name: string;
  status?: CompanyStatus;
  priority?: Priority;
  managerId?: string | null;
  contacts?: Array<{ firstName?: string; lastName?: string; title?: string; isPrimary?: boolean }>;
  industry?: string | null;
};

type DashboardPayload = {
  stats?: {
    companies?: number;
    newLeads?: number;
    emailsSent?: number;
    linkedinSent?: number;
    replies?: number;
    followUps?: number;
  };
};

function actionForStatus(status?: CompanyStatus): WorklistItem["action"] {
  if (!status) return "other";
  if (status === "NEW_LEAD" || status === "NOT_CONTACTED" || status === "AWAITING_REPLY") {
    return "phone";
  }
  if (
    status === "FIRST_EMAIL_SENT" ||
    status === "LINKEDIN_SENT" ||
    status === "FOLLOWUP_1" ||
    status === "FOLLOWUP_2" ||
    status === "PROPOSAL_SENT"
  ) {
    return "mail";
  }
  return "other";
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [session, setSession] = useState<Session | null>(null);
  const [worklist, setWorklist] = useState<WorklistItem[]>([]);
  const [metrics, setMetrics] = useState<WorklistMetrics>({});

  const showWorklist =
    pathname.startsWith("/companies") ||
    pathname.startsWith("/leads") ||
    pathname === "/";

  const activeId = pathname.match(/^\/companies\/([^/]+)/)?.[1];

  useEffect(() => {
    api<Session>("/api/auth/me")
      .then(setSession)
      .catch(() => setSession(null));
  }, []);

  useEffect(() => {
    if (!showWorklist) return;

    Promise.all([
      api<{ items?: CompanyRow[] } | CompanyRow[]>("/api/v1/companies?limit=20&sort=priority"),
      api<DashboardPayload>("/api/v1/analytics/dashboard").catch(() => null),
    ])
      .then(([companiesData, dashboard]) => {
        const rows = Array.isArray(companiesData) ? companiesData : companiesData.items || [];
        const stats = dashboard?.stats;
        const assigned = rows.filter((c) => c.managerId || c.managerId === undefined).length;

        setMetrics({
          worklist: stats?.followUps ?? rows.length,
          newLeads: stats?.newLeads ?? rows.filter((c) => c.status === "NEW_LEAD").length,
          updates: (stats?.emailsSent ?? 0) + (stats?.linkedinSent ?? 0) + (stats?.replies ?? 0),
          assigned: stats?.followUps ?? assigned,
        });

        setWorklist(
          rows.map((c) => {
            const primary = c.contacts?.find((x) => x.isPrimary) || c.contacts?.[0];
            return {
              id: c.id,
              name: primary ? fullName(primary.firstName, primary.lastName) : c.name,
              title: primary?.title
                ? `${primary.title} — ${c.name}`
                : c.industry
                  ? `${c.industry} — ${c.name}`
                  : c.name,
              companyName: c.name,
              priority: c.priority,
              statusLabel: c.status ? companyStatusLabels[c.status] : undefined,
              action: actionForStatus(c.status),
            } satisfies WorklistItem;
          }),
        );
      })
      .catch(() => {
        setWorklist([]);
        setMetrics({});
      });
  }, [showWorklist]);

  return (
    <AppShell
      userName={session?.name}
      avatarUrl={session?.avatarUrl}
      secondary={
        showWorklist ? (
          <WorklistPanel items={worklist} metrics={metrics} activeId={activeId} />
        ) : undefined
      }
    >
      {children}
    </AppShell>
  );
}
