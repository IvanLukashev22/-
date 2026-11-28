"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { SimpleBarChart } from "@/components/charts/simple-charts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { formatDate, formatMoney } from "@/lib/utils";

type Tab = "dashboard" | "expenses" | "subscriptions" | "salaries";

export default function FinancePage() {
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [stats, setStats] = useState<any>(null);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [salaries, setSalaries] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [openExpense, setOpenExpense] = useState(false);
  const [openSub, setOpenSub] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    title: "",
    categoryId: "",
    amount: "",
    currency: "EUR",
    paidAt: new Date().toISOString().slice(0, 16),
    type: "ONE_TIME",
  });
  const [subForm, setSubForm] = useState({
    name: "",
    amount: "",
    currency: "EUR",
    period: "MONTHLY",
    nextPaymentAt: new Date().toISOString().slice(0, 16),
  });

  async function load() {
    setLoading(true);
    try {
      const [s, e, sub, sal, emp, cats] = await Promise.all([
        api("/api/v1/finance/statistics"),
        api<{ items: any[] }>("/api/v1/expenses?limit=100"),
        api<{ items: any[] }>("/api/v1/subscriptions"),
        api<{ items: any[] }>("/api/v1/salaries").catch(() => ({ items: [] })),
        api<{ items: any[] }>("/api/v1/employees").catch(() => ({ items: [] })),
        api<{ items: any[] }>("/api/v1/expense-categories").catch(() => ({ items: [] })),
      ]);
      setStats(s);
      setExpenses(e.items || []);
      setSubscriptions(sub.items || []);
      setSalaries(sal.items || []);
      setEmployees(emp.items || []);
      setCategories(cats.items || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createExpense(e: FormEvent) {
    e.preventDefault();
    await api("/api/v1/expenses", {
      method: "POST",
      json: {
        ...expenseForm,
        amount: Number(expenseForm.amount),
        paidAt: new Date(expenseForm.paidAt).toISOString(),
      },
    });
    toast({ title: "Расход добавлен", tone: "success" });
    setOpenExpense(false);
    load();
  }

  async function createSub(e: FormEvent) {
    e.preventDefault();
    await api("/api/v1/subscriptions", {
      method: "POST",
      json: {
        ...subForm,
        amount: Number(subForm.amount),
        nextPaymentAt: new Date(subForm.nextPaymentAt).toISOString(),
      },
    });
    toast({ title: "Подписка добавлена", tone: "success" });
    setOpenSub(false);
    load();
  }

  return (
    <div className="animate-fadeUp space-y-4">
      <PageHeader
        title="Финансы"
        description="Учёт расходов, подписок и зарплат Tolkapak."
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setOpenSub(true)}>
              Подписка
            </Button>
            <Button size="sm" onClick={() => setOpenExpense(true)}>
              Расход
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["dashboard", "Dashboard"],
            ["expenses", "Расходы"],
            ["subscriptions", "Подписки"],
            ["salaries", "Зарплаты"],
          ] as const
        ).map(([k, label]) => (
          <Button key={k} size="sm" variant={tab === k ? "lime" : "outline"} onClick={() => setTab(k)}>
            {label}
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-8 w-8" />
        </div>
      ) : tab === "dashboard" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="За месяц" value={formatMoney(stats?.cards?.month?.total || 0, stats?.baseCurrency)} accent="lime" />
            <StatCard label="За год" value={formatMoney(stats?.cards?.year?.total || 0, stats?.baseCurrency)} />
            <StatCard label="За неделю" value={formatMoney(stats?.cards?.week?.total || 0, stats?.baseCurrency)} accent="cool" />
            <StatCard label="Подписки / мес" value={formatMoney(stats?.cards?.subscriptionsMonth?.total || 0, stats?.baseCurrency)} accent="mid" />
          </div>
          <div className="tk-card p-5">
            <h3 className="mb-4 font-display text-xl">Динамика расходов</h3>
            <SimpleBarChart
              data={(stats?.monthlySeries || []).map((m: any) => ({ label: m.month.slice(5), value: m.total }))}
              yLabel="Сумма"
            />
            {stats?.comparison ? (
              <p className="mt-3 text-sm text-ink/55">
                vs прошлый месяц: {formatMoney(stats.comparison.delta || 0, stats.baseCurrency)}
              </p>
            ) : null}
          </div>
        </>
      ) : tab === "expenses" ? (
        <div className="tk-card divide-y divide-black/5">
          {expenses.map((e) => (
            <div key={e.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div>
                <p className="font-medium">{e.title}</p>
                <p className="text-xs text-ink/45">
                  {e.category?.name} · {formatDate(e.paidAt)} · {e.type === "RECURRING" ? "Регулярный" : "Разовый"}
                </p>
              </div>
              <p className="font-semibold">{formatMoney(Number(e.amount), e.currency)}</p>
            </div>
          ))}
        </div>
      ) : tab === "subscriptions" ? (
        <div className="grid gap-3 md:grid-cols-2">
          {subscriptions.map((s) => (
            <div key={s.id} className="tk-card p-5">
              <p className="font-display text-xl">{s.name}</p>
              <p className="mt-2 text-2xl font-semibold">{formatMoney(Number(s.amount), s.currency)}</p>
              <p className="mt-1 text-xs text-ink/50">
                {s.period} · следующий платёж {formatDate(s.nextPaymentAt)} · {s.status}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="tk-card divide-y divide-black/5">
            {employees.map((e) => (
              <div key={e.id} className="flex justify-between px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">{e.name}</p>
                  <p className="text-xs text-ink/45">{e.title}</p>
                </div>
                <p>{formatMoney(Number(e.salary), e.currency)}</p>
              </div>
            ))}
          </div>
          <div className="tk-card divide-y divide-black/5">
            {salaries.map((s) => (
              <div key={s.id} className="flex justify-between px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">{s.employee?.name || s.period}</p>
                  <p className="text-xs text-ink/45">{s.period} · {s.status}</p>
                </div>
                <p>{formatMoney(Number(s.amount) + Number(s.bonus || 0), s.currency)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal open={openExpense} onClose={() => setOpenExpense(false)} title="Новый расход">
        <form onSubmit={createExpense} className="space-y-3">
          <Input required placeholder="Название" value={expenseForm.title} onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })} />
          <Select required value={expenseForm.categoryId} onChange={(e) => setExpenseForm({ ...expenseForm, categoryId: e.target.value })}>
            <option value="">Категория</option>
            {categories.map((c: any) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Input required type="number" placeholder="Сумма" value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })} />
          <Select value={expenseForm.currency} onChange={(e) => setExpenseForm({ ...expenseForm, currency: e.target.value })}>
            {["EUR", "USD", "GBP", "RUB"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Input type="datetime-local" value={expenseForm.paidAt} onChange={(e) => setExpenseForm({ ...expenseForm, paidAt: e.target.value })} />
          <Select value={expenseForm.type} onChange={(e) => setExpenseForm({ ...expenseForm, type: e.target.value })}>
            <option value="ONE_TIME">Разовый</option>
            <option value="RECURRING">Регулярный</option>
          </Select>
          <Button type="submit" className="w-full">
            Сохранить
          </Button>
        </form>
      </Modal>

      <Modal open={openSub} onClose={() => setOpenSub(false)} title="Новая подписка">
        <form onSubmit={createSub} className="space-y-3">
          <Input required placeholder="Сервис" value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} />
          <Input required type="number" placeholder="Сумма" value={subForm.amount} onChange={(e) => setSubForm({ ...subForm, amount: e.target.value })} />
          <Select value={subForm.period} onChange={(e) => setSubForm({ ...subForm, period: e.target.value })}>
            <option value="MONTHLY">Ежемесячно</option>
            <option value="QUARTERLY">Ежеквартально</option>
            <option value="YEARLY">Ежегодно</option>
          </Select>
          <Input type="datetime-local" value={subForm.nextPaymentAt} onChange={(e) => setSubForm({ ...subForm, nextPaymentAt: e.target.value })} />
          <Button type="submit" className="w-full">
            Сохранить
          </Button>
        </form>
      </Modal>
    </div>
  );
}
