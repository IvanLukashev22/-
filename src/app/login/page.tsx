"use client";

import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Asterisk } from "lucide-react";
import { api } from "@/lib/client-api";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export default function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await api("/api/auth/login", { method: "POST", json: { email, password } });
      toast({ title: "Добро пожаловать", tone: "success" });
      router.replace(params.get("next") || "/");
      router.refresh();
    } catch (err) {
      toast({
        title: "Не удалось войти",
        description: err instanceof Error ? err.message : "Проверьте данные",
        tone: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(217,246,90,0.35),transparent_45%),radial-gradient(ellipse_at_bottom_right,rgba(184,164,255,0.28),transparent_40%),#E5E5E5]" />
      <div className="absolute -left-20 top-20 h-64 w-64 rounded-full bg-lime/40 blur-3xl" />
      <div className="absolute -right-16 bottom-10 h-72 w-72 rounded-full bg-mid/30 blur-3xl" />

      <div className="relative z-10 grid w-full max-w-5xl overflow-hidden rounded-[36px] bg-white/70 shadow-soft backdrop-blur md:grid-cols-[1.1fr_0.9fr]">
        <div className="relative hidden bg-ink p-10 text-white md:flex md:flex-col md:justify-between">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-lime text-ink">
            <Asterisk className="h-7 w-7" strokeWidth={2.5} />
          </div>
          <div>
            <p className="mb-3 text-sm uppercase tracking-[0.2em] text-white/40">Tolkapak</p>
            <h1 className="font-display text-5xl leading-tight">
              CRM для<br />экспортных<br />продаж
            </h1>
            <p className="mt-4 max-w-sm text-sm text-white/55">
              Worklist, сделки и follow-up в одном премиальном пространстве.
            </p>
          </div>
          <div className="rounded-[28px] bg-lime p-5 text-ink">
            <p className="text-sm font-semibold">Безопасный вход</p>
            <p className="mt-1 text-xs opacity-70">Используйте учётную запись, созданную при установке.</p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col justify-center p-8 sm:p-10">
          <div className="mb-8 md:hidden">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-lime">
              <Asterisk className="h-6 w-6" />
            </div>
            <h1 className="font-display text-3xl">Tolkapak CRM</h1>
          </div>
          <h2 className="font-display text-3xl text-ink">Вход</h2>
          <p className="mt-2 text-sm text-ink/50">Войдите, чтобы открыть рабочее пространство.</p>

          <label className="mt-8 block text-xs font-semibold uppercase tracking-wide text-ink/40">
            Email
            <Input
              className="mt-2"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </label>
          <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-ink/40">
            Пароль
            <Input
              className="mt-2"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </label>

          <Button type="submit" className="mt-8 w-full" size="lg" disabled={loading}>
            {loading ? "Входим…" : "Войти"}
          </Button>
        </form>
      </div>
    </div>
  );
}
