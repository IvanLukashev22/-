"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import { Empty } from "@/components/ui/empty";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { dealStageLabels } from "@/lib/labels";
import { formatMoney } from "@/lib/utils";
import type { DealStage } from "@prisma/client";

type Deal = {
  id: string;
  title: string;
  amount: number | string;
  currency: string;
  stage: DealStage;
  probability?: number;
  company?: { id: string; name: string; country?: { flagEmoji?: string } };
};

type Company = { id: string; name: string };

const STAGES = Object.keys(dealStageLabels) as DealStage[];

export default function DealsPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [dragging, setDragging] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [form, setForm] = useState({
    title: "",
    companyId: "",
    amount: "",
    currency: "EUR",
    stage: "NEW_INTEREST" as DealStage,
    comment: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<{ items?: Deal[] }>("/api/v1/deals?limit=100");
      setRows(data.items || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    api<{ items?: Company[] }>("/api/v1/companies?limit=100")
      .then((d) => setCompanies(d.items || []))
      .catch(() => setCompanies([]));
  }, [load]);

  async function patchStage(id: string, stage: DealStage) {
    try {
      await api(`/api/v1/deals/${id}`, { method: "PATCH", json: { stage } });
      setRows((prev) => prev.map((d) => (d.id === id ? { ...d, stage } : d)));
      toast({ title: "Стадия обновлена", tone: "success" });
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
      await load();
    }
  }

  async function createDeal() {
    try {
      await api("/api/v1/deals", {
        method: "POST",
        json: {
          title: form.title,
          companyId: form.companyId,
          amount: Number(form.amount),
          currency: form.currency,
          stage: form.stage,
          comment: form.comment || null,
        },
      });
      toast({ title: "Сделка создана", tone: "success" });
      setCreateOpen(false);
      await load();
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    }
  }

  return (
    <div>
      <PageHeader
        title="Сделки"
        description="Канбан по стадиям. Перетащите карточку, чтобы сменить этап."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Создать
          </Button>
        }
      />

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8" />
        </div>
      ) : rows.length === 0 ? (
        <Empty
          title="Сделок нет"
          description="Создайте первую сделку."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> Создать
            </Button>
          }
        />
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {STAGES.map((stage) => {
            const items = rows.filter((d) => d.stage === stage);
            const total = items.reduce((s, d) => s + Number(d.amount || 0), 0);
            return (
              <div
                key={stage}
                className="w-72 shrink-0 rounded-[28px] bg-white p-3 shadow-card"
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragging) void patchStage(dragging, stage);
                  setDragging(null);
                }}
              >
                <div className="mb-1 flex items-center justify-between px-1">
                  <h3 className="text-sm font-semibold">{dealStageLabels[stage]}</h3>
                  <span className="rounded-full bg-soft px-2 py-0.5 text-xs">{items.length}</span>
                </div>
                <p className="mb-3 px-1 text-xs text-ink/40">{formatMoney(total, "EUR")}</p>
                <div className="space-y-2">
                  {items.map((d) => (
                    <div
                      key={d.id}
                      draggable
                      onDragStart={() => setDragging(d.id)}
                      className="cursor-grab rounded-2xl bg-soft/70 p-3 active:cursor-grabbing"
                    >
                      <p className="text-sm font-medium">{d.title}</p>
                      {d.company ? (
                        <Link
                          href={`/companies/${d.company.id}`}
                          className="mt-1 block text-xs text-ink/45 hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {d.company.country?.flagEmoji} {d.company.name}
                        </Link>
                      ) : null}
                      <p className="mt-2 font-bold tracking-tight text-lg">
                        {formatMoney(Number(d.amount), d.currency || "EUR")}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Новая сделка">
        <div className="space-y-3">
          <Input
            placeholder="Название"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          />
          <Select value={form.companyId} onChange={(e) => setForm((f) => ({ ...f, companyId: e.target.value }))}>
            <option value="">Компания</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-2">
            <Input
              placeholder="Сумма"
              type="number"
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
            />
            <Select value={form.currency} onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}>
              {["EUR", "USD", "GBP", "PLN", "CZK"].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <Select
            value={form.stage}
            onChange={(e) => setForm((f) => ({ ...f, stage: e.target.value as DealStage }))}
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {dealStageLabels[s]}
              </option>
            ))}
          </Select>
          <Textarea
            placeholder="Комментарий"
            value={form.comment}
            onChange={(e) => setForm((f) => ({ ...f, comment: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Отмена
            </Button>
            <Button
              onClick={() => void createDeal()}
              disabled={!form.title || !form.companyId || !form.amount}
            >
              Создать
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
