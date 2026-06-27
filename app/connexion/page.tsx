"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { Button, Card, Field, Input } from "@/components/ui";
import { getSupabaseClient } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [accessCode, setAccessCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessCode }),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(payload.error ?? "Connexion refusée.");
        return;
      }

      const log = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        action: "Connexion",
        entityType: "auth",
        user: "OPERATEUR",
        details: "Accès par code unique",
      };
      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.from("action_logs").insert({
          id: log.id,
          created_at: log.createdAt,
          action: log.action,
          entity_type: log.entityType,
          user_label: log.user,
          details: log.details,
        });
      } else {
        const logs = JSON.parse(localStorage.getItem("crossdock-trace-audit-v1") ?? "[]");
        localStorage.setItem("crossdock-trace-audit-v1", JSON.stringify([log, ...logs].slice(0, 500)));
      }

      const nextPath = new URLSearchParams(window.location.search).get("next");
      router.replace(nextPath || "/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top_left,#ffedd5,transparent_32%),linear-gradient(135deg,#0f1f35,#172b49)] px-4 py-10">
      <Card className="w-full max-w-md overflow-hidden border-white/10 bg-white/95 shadow-2xl">
        <div className="bg-[#15253d] px-6 py-7 text-white">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-500 text-white">
              <LockKeyhole className="h-7 w-7" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[.18em] text-orange-300">Accès sécurisé</p>
              <h1 className="mt-1 text-2xl font-black">CrossDock Trace</h1>
            </div>
          </div>
          <p className="mt-5 text-sm leading-6 text-slate-300">
            Saisissez le code d’accès unique. Le contrôle reste effectué côté serveur.
          </p>
        </div>

        <form onSubmit={submit} className="grid gap-5 p-6">
          <Field label="Code d’accès" required>
            <div className="relative">
              <LockKeyhole className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="password"
                value={accessCode}
                onChange={(event) => setAccessCode(event.target.value)}
                placeholder="Code confidentiel"
                className="pl-10"
                autoFocus
                required
              />
            </div>
          </Field>

          {error && (
            <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          <Button type="submit" loading={loading} disabled={!accessCode.trim()}>
            Se connecter
          </Button>

          <p className="text-xs leading-5 text-slate-500">
            Code de production temporaire : configuré côté serveur dans `CROSSDOCK_ACCESS_CODE`.
          </p>
        </form>
      </Card>
    </main>
  );
}
