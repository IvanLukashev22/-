"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { formatDate, fullName } from "@/lib/utils";

type Contact = {
  id: string;
  firstName: string;
  lastName: string;
  title?: string | null;
  email?: string | null;
  phone?: string | null;
  linkedinUrl?: string | null;
  isPrimary?: boolean;
  createdAt?: string;
  companyId: string;
  company?: { id: string; name: string; country?: { name: string; flagEmoji?: string } };
};

type Company = { id: string; name: string };

export default function ContactsPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [form, setForm] = useState({
    companyId: "",
    firstName: "",
    lastName: "",
    title: "",
    email: "",
    phone: "",
    linkedinUrl: "",
    isPrimary: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<{ items?: Contact[] }>(
        `/api/v1/contacts?limit=100${q ? `&q=${encodeURIComponent(q)}` : ""}`,
      );
      setRows(data.items || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    void load();
    api<{ items?: Company[] }>("/api/v1/companies?limit=100")
      .then((d) => setCompanies(d.items || []))
      .catch(() => setCompanies([]));
  }, [load]);

  const columns: Column<Contact>[] = useMemo(
    () => [
      {
        key: "name",
        header: "Контакт",
        render: (r) => (
          <div>
            <p className="font-semibold">
              {fullName(r.firstName, r.lastName)}
              {r.isPrimary ? <span className="ml-2 text-xs text-lime-700">основной</span> : null}
            </p>
            <p className="text-xs text-ink/45">{r.title || "—"}</p>
          </div>
        ),
      },
      {
        key: "company",
        header: "Компания",
        render: (r) =>
          r.company ? (
            <Link href={`/companies/${r.company.id}`} className="hover:underline" onClick={(e) => e.stopPropagation()}>
              {r.company.country?.flagEmoji} {r.company.name}
            </Link>
          ) : (
            "—"
          ),
      },
      { key: "email", header: "Email", render: (r) => r.email || "—" },
      { key: "phone", header: "Телефон", render: (r) => r.phone || "—" },
      { key: "createdAt", header: "Создан", render: (r) => formatDate(r.createdAt) },
      {
        key: "actions",
        header: "",
        render: (r) => (
          <Button
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.stopPropagation();
              setDeleteId(r.id);
            }}
          >
            <Trash2 className="h-4 w-4 text-danger" />
          </Button>
        ),
      },
    ],
    [],
  );

  async function createContact() {
    try {
      await api("/api/v1/contacts", {
        method: "POST",
        json: {
          companyId: form.companyId,
          firstName: form.firstName,
          lastName: form.lastName,
          title: form.title || null,
          email: form.email || null,
          phone: form.phone || null,
          linkedinUrl: form.linkedinUrl || null,
          isPrimary: form.isPrimary,
        },
      });
      toast({ title: "Контакт создан", tone: "success" });
      setCreateOpen(false);
      setForm({
        companyId: "",
        firstName: "",
        lastName: "",
        title: "",
        email: "",
        phone: "",
        linkedinUrl: "",
        isPrimary: false,
      });
      await load();
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    }
  }

  async function removeContact() {
    if (!deleteId) return;
    try {
      await api(`/api/v1/contacts/${deleteId}`, { method: "DELETE" });
      toast({ title: "Контакт удалён", tone: "success" });
      setDeleteId(null);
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
        title="Контакты"
        description="Люди в компаниях: email, телефон, LinkedIn."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Добавить
          </Button>
        }
      />

      <div className="mb-4 flex gap-3 rounded-[28px] bg-white p-4 shadow-card">
        <Input placeholder="Поиск…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
        <Button variant="dark" onClick={() => void load()}>
          Найти
        </Button>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        emptyTitle="Контактов нет"
        emptyDescription="Добавьте первый контакт к компании."
      />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Новый контакт">
        <div className="space-y-3">
          <Select value={form.companyId} onChange={(e) => setForm((f) => ({ ...f, companyId: e.target.value }))}>
            <option value="">Компания</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="Имя" value={form.firstName} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} />
            <Input placeholder="Фамилия" value={form.lastName} onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} />
          </div>
          <Input placeholder="Должность" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
          <Input placeholder="Email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          <Input placeholder="Телефон" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
          <Input placeholder="LinkedIn URL" value={form.linkedinUrl} onChange={(e) => setForm((f) => ({ ...f, linkedinUrl: e.target.value }))} />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isPrimary}
              onChange={(e) => setForm((f) => ({ ...f, isPrimary: e.target.checked }))}
            />
            Основной контакт
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Отмена
            </Button>
            <Button
              onClick={() => void createContact()}
              disabled={!form.companyId || !form.firstName || !form.lastName}
            >
              Создать
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={() => void removeContact()}
        title="Удалить контакт?"
        description="Контакт будет удалён безвозвратно."
        confirmLabel="Удалить"
        danger
      />
    </div>
  );
}
