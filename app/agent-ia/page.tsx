"use client";

import { FormEvent, useMemo, useState } from "react";
import { BarChart3, BotMessageSquare, Database, Lightbulb, Send, Sparkles, Table2, UserRound } from "lucide-react";
import { Button, Card, PageHeading } from "@/components/ui";
import { type AgentAnswer, agentSuggestions, answerCrossDockQuestion } from "@/lib/local-agent";
import { roleLabels } from "@/lib/settings";
import { useSettings } from "@/providers/settings-provider";
import { useTraceability } from "@/providers/traceability-provider";

type ChatMessage =
  | { id: string; role: "user"; content: string }
  | { id: string; role: "assistant"; content: string; answer?: AgentAnswer };

const initialMessages: ChatMessage[] = [
  {
    id: "welcome",
    role: "assistant",
    content: "Bonjour, je suis l’agent IA local de CrossDock Trace. Posez-moi une question sur le stock, les travées, les réceptions, les expéditions, les litiges ou les retards.",
  },
];

function createMessageId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function toneClass(tone: AgentAnswer["keyFigures"][number]["tone"]) {
  if (tone === "good") return "border-emerald-100 bg-emerald-50 text-emerald-700";
  if (tone === "warning") return "border-amber-100 bg-amber-50 text-amber-700";
  if (tone === "danger") return "border-red-100 bg-red-50 text-red-700";
  return "border-slate-100 bg-slate-50 text-slate-700";
}

function AgentChart({ answer }: { answer: AgentAnswer }) {
  if (!answer.chart?.data.length) return null;
  const maxValue = Math.max(1, ...answer.chart.data.map((item) => item.value));

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4">
      <div className="mb-4 flex items-center gap-2">
        <BarChart3 className="h-4 w-4 text-orange-500" />
        <h4 className="text-sm font-bold text-ink">{answer.chart.title}</h4>
      </div>
      <div className="grid gap-3">
        {answer.chart.data.map((item) => (
          <div key={item.label} className="grid gap-1.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-slate-600">{item.label}</span>
              <span className="font-bold text-ink">{item.value}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-orange-500" style={{ width: `${Math.max(6, (item.value / maxValue) * 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AgentTable({ answer }: { answer: AgentAnswer }) {
  if (!answer.table?.rows.length) return null;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
      <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
        <Table2 className="h-4 w-4 text-orange-500" />
        <h4 className="text-sm font-bold text-ink">Tableau de calcul</h4>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {answer.table.columns.map((column) => (
                <th key={column} className="whitespace-nowrap px-4 py-3 font-bold">{column}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {answer.table.rows.map((row, rowIndex) => (
              <tr key={`${answer.title}-${rowIndex}`} className="text-slate-700">
                {row.map((cell, cellIndex) => (
                  <td key={`${answer.title}-${rowIndex}-${cellIndex}`} className="whitespace-nowrap px-4 py-3 font-medium">{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AssistantAnswer({ answer }: { answer: AgentAnswer }) {
  return (
    <div className="grid gap-4">
      <div>
        <h3 className="text-base font-extrabold text-ink">{answer.title}</h3>
        <p className="mt-1 text-sm leading-6 text-slate-600">{answer.response}</p>
      </div>

      {answer.keyFigures.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {answer.keyFigures.map((figure) => (
            <div key={figure.label} className={`rounded-2xl border p-3 ${toneClass(figure.tone)}`}>
              <p className="text-xl font-black">{figure.value}</p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide opacity-80">{figure.label}</p>
            </div>
          ))}
        </div>
      )}

      <AgentChart answer={answer} />
      <AgentTable answer={answer} />

      <details className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 open:bg-white">
        <summary className="cursor-pointer text-sm font-bold text-ink">Méthode de calcul utilisée</summary>
        <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-sm leading-6 text-slate-600">
          {answer.method.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </details>
    </div>
  );
}

export default function AgentIaPage() {
  const { pallets, shipments, disputes, loading } = useTraceability();
  const { settings } = useSettings();
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [question, setQuestion] = useState("");
  const activeUser = settings.users.testProfiles.find((profile) => profile.id === settings.users.activeTestUserId) ?? settings.users.testProfiles[0];

  const dataSummary = useMemo(() => {
    const stock = pallets.filter((pallet) => pallet.status !== "expediee").length;
    const openDisputes = disputes.filter((dispute) => dispute.status !== "resolu").length;
    return [
      { label: "Palettes lues", value: pallets.length },
      { label: "En stock", value: stock },
      { label: "Expéditions", value: shipments.length },
      { label: "Litiges ouverts", value: openDisputes },
    ];
  }, [disputes, pallets, shipments]);

  const askQuestion = (nextQuestion: string) => {
    const trimmed = nextQuestion.trim();
    if (!trimmed) return;

    const answer = answerCrossDockQuestion(trimmed, {
      pallets,
      shipments,
      disputes,
      thresholds: settings.crossDock,
      now: new Date(),
    });

    setMessages((current) => [
      ...current,
      { id: createMessageId(), role: "user", content: trimmed },
      { id: createMessageId(), role: "assistant", content: answer.response, answer },
    ]);
    setQuestion("");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    askQuestion(question);
  };

  return (
    <div className="grid gap-7">
      <PageHeading
        eyebrow="Analyse locale"
        title="Agent IA CrossDock Trace"
        description="Posez une question en langage naturel. En mode test, l’agent calcule ses réponses directement depuis le localStorage et les données de démonstration, sans API externe."
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 bg-gradient-to-r from-[#15253d] to-[#203b61] p-4 text-white sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10 text-orange-300">
                  <BotMessageSquare className="h-6 w-6" />
                </span>
                <div>
                  <h2 className="text-lg font-black">Assistant opérationnel</h2>
                  <p className="text-xs text-slate-300">Moteur d’analyse local, prêt pour une future connexion Supabase/OpenAI.</p>
                </div>
              </div>
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1.5 text-xs font-bold text-emerald-100">
                <Database className="h-3.5 w-3.5" />
                Aucun appel externe
              </span>
            </div>
          </div>

          <div className="h-[min(68vh,720px)] overflow-y-auto bg-slate-50/70 p-3 sm:p-5">
            <div className="grid gap-4">
              {messages.map((message) => {
                const isUser = message.role === "user";

                return (
                  <div key={message.id} className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}>
                    {!isUser && (
                      <span className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-orange-100 text-orange-600">
                        <BotMessageSquare className="h-5 w-5" />
                      </span>
                    )}
                    <div className={`max-w-[920px] rounded-3xl p-4 shadow-sm ${isUser ? "bg-orange-500 text-white" : "border border-slate-200 bg-white text-slate-700"}`}>
                      {message.role === "assistant" && message.answer ? (
                        <AssistantAnswer answer={message.answer} />
                      ) : (
                        <p className="text-sm leading-6">{message.content}</p>
                      )}
                    </div>
                    {isUser && (
                      <span className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-navy text-xs font-black text-white">
                        {activeUser?.avatar ?? <UserRound className="h-5 w-5" />}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="border-t border-slate-100 bg-white p-3 sm:p-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Ex. Combien de palettes sont dans la travée JAPA ?"
                className="min-h-12 flex-1 rounded-2xl border border-slate-200 bg-white px-4 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-100"
                disabled={loading}
              />
              <Button type="submit" disabled={loading || !question.trim()} className="sm:min-w-36">
                <Send className="h-4 w-4" />
                Envoyer
              </Button>
            </div>
          </form>
        </Card>

        <aside className="grid gap-5 self-start">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-orange-500" />
              <h2 className="font-bold text-ink">Questions rapides</h2>
            </div>
            <div className="mt-4 grid gap-2">
              {agentSuggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => askQuestion(suggestion)}
                  className="rounded-2xl border border-slate-200 bg-white px-3 py-3 text-left text-sm font-medium leading-5 text-slate-600 transition hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-orange-500" />
              <h2 className="font-bold text-ink">Données analysées</h2>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {dataSummary.map((item) => (
                <div key={item.label} className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-2xl font-black text-ink">{item.value}</p>
                  <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{item.label}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-500">
              Source actuelle : mode test localStorage. Les interfaces du moteur sont séparées pour brancher ensuite Supabase et un modèle OpenAI sans refaire l’écran.
            </p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-orange-500" />
              <h2 className="font-bold text-ink">Bon à savoir</h2>
            </div>
            <ul className="mt-4 list-disc space-y-2 pl-4 text-sm leading-6 text-slate-600">
              <li>Les réponses sont calculées en français à partir des palettes, expéditions et litiges chargés.</li>
              <li>Chaque réponse affiche la méthode de calcul pour rester vérifiable par les équipes JTEKT.</li>
              <li>Les tableaux et graphiques apparaissent automatiquement quand ils aident la lecture.</li>
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}
