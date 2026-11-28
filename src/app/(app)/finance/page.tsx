"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { PeriodFilter, type PeriodKey } from "@/components/shared/period-filter";
import { StatCard } from "@/components/shared/stat-card";
import { DataTable, type Column } from "@/components/shared/data-table";
import { SimplePieChart } from "@/components/charts/simple-charts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import { Empty } from "@/components/ui/empty";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { cn, formatDate, formatMoney } from "@/lib/utils";

type Tab = "dashboard" | "expenses" | "subscriptions" | "salaries" | "employees";

type FinanceStats = {
  base: string;
  expenses: { total: number; count: number };
  subscriptions: { activeMonthly: number; count: number };
  salaries: { total: number; count: number };
  byCategory: Array<{ id: string; name: string; total: number; count: number }>;
  categories: Array<{ id: string; name: string }>;
  grandTotal: number;
};

type Expense = {
  id: string;
  title: string;
  amount: number | string;
  currency: string;
  paidAt: string;
  vendor?: string | null;
  category?: { name: string };
};

type Subscription = {
  id: string;
  name: string;
  amount: number | string;
  currency: string;
  period: string;
  status: string;
  nextPaymentAt: string;
  category?: { name: string } | null;
};

type Salary = {
  id: string;
  amount: number | string;
  bonus?: number | string;
  currency: string;
  period: string;
  status: string;
  paidAt?: string | null;
  employee?: { name: string };
};

type Employee = {
  id: string;
  name: string;
  title?: string | null;
  salary: number | string;
  currency: string;
};

function periodQuery(period: PeriodKey) {
  if (period === "all") return "";
  const to = new Date();
  const from = new Date();
  if (period === "7d") from.setDate(from.getDate() - 7);
  else if (period === "30d") from.setDate(from.getDate() - 30);
  else if (period === "90d") from.setDate(from.getDate() - 90);
  else if (period === "ytd") from.setMonth(0, 1);
  return `from=${from.toISOString()}&to=${to.toISOString()}`;
}

export default function FinancePage() {
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [stats, setStats] = useState<FinanceStats | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [salaries, setSalaries] = useState<Salary[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  const [expenseForm, setExpenseForm] = useState({
    title: "",
    categoryId: "",
    amount: "",
    currency: "EUR",
    paidAt: new Date().toISOString().slice(0, 10),
    vendor: "",
  });
  const [subForm, setSubForm] = useState({
    name: "",
    amount: "",
    currency: "EUR",
    period: "MONTHLY",
    nextPaymentAt: new Date().toISOString().slice(0, 10),
    categoryId: "",
  });
  const [salaryForm, setSalaryForm] = useState({
    employeeId: "",
    amount: "",
    bonus: "0",
    currency: "EUR",
    period: new Date().toISOString().slice(0, 7),
    paidAt: "",
  });
  const [employeeForm, setEmployeeForm] = useState({
    name: "",
    title: "",
    salary: "",
    currency: "EUR",
  });

  const load = useCallback(async () => {
    setLoading(true);
    const q = periodQuery(period);
    try {
      if (tab === "dashboard") {
        const data = await api<FinanceStats>(`/api/v1/finance/statistics${q ? `?${q}` : ""}`);
        setStats(data);
      } else if (tab === "expenses") {
        const [ex, st] = await Promise.all([
          api<{ items?: Expense[] }>(`/api/v1/expenses?limit=100${q ? `&${q}` : ""}`),
          api<FinanceStats>(`/api/v1/finance/statistics${q ? `?${q}` : ""}`),
        ]);
        setExpenses(ex.items || []);
        setStats(st);
      } else if (tab === "subscriptions") {
        const [s, st] = await Promise.all([
          api<{ items?: Subscription[] }>("/api/v1/subscriptions?limit=100"),
          api<FinanceStats>("/api/v1/finance/statistics"),
        ]);
        setSubs(s.items || []);
        setStats(st);
      } else if (tab === "salaries") {
        const [s, e] = await Promise.all([
          api<{ items?: Salary[] }>("/api/v1/salaries?limit=100"),
          api<{ items?: Employee[] }>("/api/v1/employees?limit=100"),
        ]);
        setSalaries(s.items || []);
        setEmployees(e.items || []);
      } else {
        const e = await api<{ items?: Employee[] }>("/api/v1/employees?limit=100");
        setEmployees(e.items || []);
      }
    } catch {
      /* empty */
    } finally {
      setLoading(false);
    }
  }, [tab, period]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submitCreate() {
    try {
      if (tab === "expenses") {
        await api("/api/v1/expenses", {
          method: "POST",
          json: {
            title: expenseForm.title,
            categoryId: expenseForm.categoryId,
            amount: Number(expenseForm.amount),
            currency: expenseForm.currency,
            paidAt: new Date(expenseForm.paidAt).toISOString(),
            vendor: expenseForm.vendor || null,
          },
        });
      } else if (tab === "subscriptions") {
        await api("/api/v1/subscriptions", {
          method: "POST",
          json: {
            name: subForm.name,
            amount: Number(subForm.amount),
            currency: subForm.currency,
            period: subForm.period,
            nextPaymentAt: new Date(subForm.nextPaymentAt).toISOString(),
            categoryId: subForm.categoryId || null,
          },
        });
      } else if (tab === "salaries") {
        await api("/api/v1/salaries", {
          method: "POST",
          json: {
            employeeId: salaryForm.employeeId,
            amount: Number(salaryForm.amount),
            bonus: Number(salaryForm.bonus || 0),
            currency: salaryForm.currency,
            period: salaryForm.period,
            paidAt: salaryForm.paidAt ? new Date(salaryForm.paidAt).toISOString() : null,
            status: salaryForm.paidAt ? "PAID" : "PENDING",
          },
        });
      } else if (tab === "employees") {
        await api("/api/v1/employees", {
          method: "POST",
          json: {
            name: employeeForm.name,
            title: employeeForm.title || null,
            salary: Number(employeeForm.salary),
            currency: employeeForm.currency,
          },
        });
      }
      toast({ title: "Сохранено", tone: "success" });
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

  const expenseCols: Column<Expense>[] = [
    { key: "title", header: "Расход", render: (r) => r.title },
    { key: "category", header: "Категория", render: (r) => r.category?.name || "—" },
    {
      key: "amount",
      header: "Сумма",
      render: (r) => formatMoney(Number(r.amount), r.currency),
    },
    { key: "paidAt", header: "Дата", render: (r) => formatDate(r.paidAt) },
    { key: "vendor", header: "Поставщик", render: (r) => r.vendor || "—" },
  ];

  const subCols: Column<Subscription>[] = [
    { key: "name", header: "Подписка", render: (r) => r.name },
    {
      key: "amount",
      header: "Сумма",
      render: (r) => `${formatMoney(Number(r.amount), r.currency)} / ${r.period}`,
    },
    { key: "status", header: "Статус", render: (r) => r.status },
    { key: "next", header: "След. платёж", render: (r) => formatDate(r.nextPaymentAt) },
  ];

  const salaryCols: Column<Salary>[] = [
    { key: "employee", header: "Сотрудник", render: (r) => r.employee?.name || "—" },
    { key: "period", header: "Период", render: (r) => r.period },
    {
      key: "amount",
      header: "Сумма",
      render: (r) => formatMoney(Number(r.amount) + Number(r.bonus || 0), r.currency),
    },
    { key: "status", header: "Статус", render: (r) => r.status },
  ];

  const employeeCols: Column<Employee>[] = [
    { key: "name", header: "Имя", render: (r) => r.name },
    { key: "title", header: "Должность", render: (r) => r.title || "—" },
    {
      key: "salary",
      header: "Оклад",
      render: (r) => formatMoney(Number(r.salary), r.currency),
    },
  ];

  const tabs: { id: Tab; label: string }[] = [
    { id: "dashboard", label: "Сводка" },
    { id: "expenses", label: "Расходы" },
    { id: "subscriptions", label: "Подписки" },
    { id: "salaries", label: "Зарплаты" },
    { id: "employees", label: "Сотрудники" },
  ];

  return (
    <div>
      <PageHeader
        title="Финансы"
        description="Расходы, подписки, зарплаты и сотрудники."
        actions={
          <>
            {(tab === "dashboard" || tab === "expenses") && (
              <PeriodFilter value={period} onChange={setPeriod} />
            )}
            {tab !== "dashboard" ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" /> Добавить
              </Button>
            ) : null}
          </>
        }
      />

      <div className="mb-6 inline-flex flex-wrap gap-1 rounded-full bg-white p-1 shadow-card">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-medium transition",
              tab === t.id ? "bg-lime text-ink" : "text-ink/55 hover:bg-soft",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8" />
        </div>
      ) : tab === "dashboard" ? (
        stats ? (
          <div className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Расходы" value={formatMoney(stats.expenses.total, stats.base)} accent="white" />
              <StatCard
                label="Подписки / мес"
                value={formatMoney(stats.subscriptions.activeMonthly, stats.base)}
                accent="lime"
              />
              <StatCard label="Зарплаты" value={formatMoney(stats.salaries.total, stats.base)} accent="cool" />
              <StatCard label="Итого" value={formatMoney(stats.grandTotal, stats.base)} accent="mid" />
            </div>
            <section className="tk-card p-5">
              <h2 className="mb-4 font-display text-2xl">По категориям</h2>
              {stats.byCategory.length ? (
                <SimplePieChart
                  data={stats.byCategory.map((c) => ({ label: c.name, value: c.total }))}
                />
              ) : (
                <Empty title="Нет расходов за период" />
              )}
            </section>
          </div>
        ) : (
          <Empty title="Нет финансовой статистики" />
        )
      ) : tab === "expenses" ? (
        <DataTable columns={expenseCols} rows={expenses} emptyTitle="Расходов нет" />
      ) : tab === "subscriptions" ? (
        <DataTable columns={subCols} rows={subs} emptyTitle="Подписок нет" />
      ) : tab === "salaries" ? (
        <DataTable columns={salaryCols} rows={salaries} emptyTitle="Выплат нет" />
      ) : (
        <DataTable columns={employeeCols} rows={employees} emptyTitle="Сотрудников нет" />
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={
          tab === "expenses"
            ? "Новый расход"
            : tab === "subscriptions"
              ? "Новая подписка"
              : tab === "salaries"
                ? "Новая выплата"
                : "Новый сотрудник"
        }
      >
        <div className="space-y-3">
          {tab === "expenses" ? (
            <>
              <Input
                placeholder="Название"
                value={expenseForm.title}
                onChange={(e) => setExpenseForm((f) => ({ ...f, title: e.target.value }))}
              />
              <Select
                value={expenseForm.categoryId}
                onChange={(e) => setExpenseForm((f) => ({ ...f, categoryId: e.target.value }))}
              >
                <option value="">Категория</option>
                {(stats?.categories || []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="number"
                  placeholder="Сумма"
                  value={expenseForm.amount}
                  onChange={(e) => setExpenseForm((f) => ({ ...f, amount: e.target.value }))}
                />
                <Select
                  value={expenseForm.currency}
                  onChange={(e) => setExpenseForm((f) => ({ ...f, currency: e.target.value }))}
                >
                  {["EUR", "USD", "GBP", "PLN"].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <Input
                type="date"
                value={expenseForm.paidAt}
                onChange={(e) => setExpenseForm((f) => ({ ...f, paidAt: e.target.value }))}
              />
              <Input
                placeholder="Поставщик"
                value={expenseForm.vendor}
                onChange={(e) => setExpenseForm((f) => ({ ...f, vendor: e.target.value }))}
              />
            </>
          ) : null}

          {tab === "subscriptions" ? (
            <>
              <Input
                placeholder="Название"
                value={subForm.name}
                onChange={(e) => setSubForm((f) => ({ ...f, name: e.target.value }))}
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="number"
                  placeholder="Сумма"
                  value={subForm.amount}
                  onChange={(e) => setSubForm((f) => ({ ...f, amount: e.target.value }))}
                />
                <Select
                  value={subForm.period}
                  onChange={(e) => setSubForm((f) => ({ ...f, period: e.target.value }))}
                >
                  <option value="MONTHLY">Ежемесячно</option>
                  <option value="QUARTERLY">Ежеквартально</option>
                  <option value="YEARLY">Ежегодно</option>
                </Select>
              </div>
              <Input
                type="date"
                value={subForm.nextPaymentAt}
                onChange={(e) => setSubForm((f) => ({ ...f, nextPaymentAt: e.target.value }))}
              />
              <Select
                value={subForm.categoryId}
                onChange={(e) => setSubForm((f) => ({ ...f, categoryId: e.target.value }))}
              >
                <option value="">Категория (опц.)</option>
                {(stats?.categories || []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </>
          ) : null}

          {tab === "salaries" ? (
            <>
              <Select
                value={salaryForm.employeeId}
                onChange={(e) => setSalaryForm((f) => ({ ...f, employeeId: e.target.value }))}
              >
                <option value="">Сотрудник</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </Select>
              <Input
                placeholder="Период (YYYY-MM)"
                value={salaryForm.period}
                onChange={(e) => setSalaryForm((f) => ({ ...f, period: e.target.value }))}
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="number"
                  placeholder="Сумма"
                  value={salaryForm.amount}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, amount: e.target.value }))}
                />
                <Input
                  type="number"
                  placeholder="Бонус"
                  value={salaryForm.bonus}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, bonus: e.target.value }))}
                />
              </div>
              <Input
                type="date"
                value={salaryForm.paidAt}
                onChange={(e) => setSalaryForm((f) => ({ ...f, paidAt: e.target.value }))}
              />
            </>
          ) : null}

          {tab === "employees" ? (
            <>
              <Input
                placeholder="Имя"
                value={employeeForm.name}
                onChange={(e) => setEmployeeForm((f) => ({ ...f, name: e.target.value }))}
              />
              <Input
                placeholder="Должность"
                value={employeeForm.title}
                onChange={(e) => setEmployeeForm((f) => ({ ...f, title: e.target.value }))}
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="number"
                  placeholder="Оклад"
                  value={employeeForm.salary}
                  onChange={(e) => setEmployeeForm((f) => ({ ...f, salary: e.target.value }))}
                />
                <Select
                  value={employeeForm.currency}
                  onChange={(e) => setEmployeeForm((f) => ({ ...f, currency: e.target.value }))}
                >
                  {["EUR", "USD", "GBP", "PLN"].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
            </>
          ) : null}

          {tab === "dashboard" ? <Textarea readOnly value="Выберите вкладку" /> : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Отмена
            </Button>
            <Button onClick={() => void submitCreate()}>Сохранить</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
