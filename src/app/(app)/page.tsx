"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/client-api";

type CompanyRow = {
  id: string;
  name: string;
  contacts?: Array<{ firstName?: string; lastName?: string; isPrimary?: boolean }>;
};

/**
 * Home opens the reference-style company workspace (worklist + card).
 * Prefers the Burr & Co / Jessie demo record when present.
 */
export default function HomePage() {
  const router = useRouter();
  const [error, setError] = useState(false);

  useEffect(() => {
    api<{ items?: CompanyRow[] } | CompanyRow[]>("/api/v1/companies?limit=20&sort=priority")
      .then((data) => {
        const rows = Array.isArray(data) ? data : data.items || [];
        const preferred =
          rows.find((c) => /burr/i.test(c.name)) ||
          rows.find((c) =>
            (c.contacts || []).some((x) => /jessie/i.test(`${x.firstName || ""} ${x.lastName || ""}`)),
          ) ||
          rows[0];
        if (preferred?.id) {
          router.replace(`/companies/${preferred.id}`);
        } else {
          router.replace("/companies");
        }
      })
      .catch(() => {
        setError(true);
        router.replace("/companies");
      });
  }, [router]);

  return (
    <div className="flex h-full min-h-[50vh] items-center justify-center">
      {error ? null : <Spinner className="h-8 w-8" />}
    </div>
  );
}
