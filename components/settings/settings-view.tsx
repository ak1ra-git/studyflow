"use client";

import { ArrowLeftRight, CheckCircle2, Loader2, Sparkles, UserCog } from "lucide-react";
import { useState, type FormEvent } from "react";
import { LogoutButton } from "@/components/auth/logout-button";
import type { CurrentProfile } from "@/lib/auth/current-profile";

interface SettingsViewProps {
  profile: CurrentProfile;
  allProfiles: CurrentProfile[];
  aiConfigured: boolean;
  aiProvider: string;
  aiModel: string;
}

export function SettingsView({
  profile,
  allProfiles,
  aiConfigured,
  aiProvider,
  aiModel,
}: SettingsViewProps) {
  const [name, setName] = useState(profile.name);
  const [course, setCourse] = useState(profile.course);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(
    String(profile.dailyGoalMinutes)
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileFeedback(null);

    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          course,
          dailyGoalMinutes: Number(dailyGoalMinutes) || 60,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setProfileFeedback(data.error ?? "Não foi possível salvar.");
      } else {
        setProfileFeedback("Perfil atualizado com sucesso.");
        window.location.reload();
      }
    } catch {
      setProfileFeedback("Erro de rede ao salvar perfil.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleQuickSwitch(targetId: string) {
    if (targetId === profile.id || switchingId) return;
    setSwitchingId(targetId);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId: targetId }),
      });
      if (res.ok) {
        window.location.replace("/");
      }
    } finally {
      setSwitchingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border bg-surface p-6 shadow-card">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            Configurações
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Edite seu perfil de estudos ou alterne rapidamente entre perfis.
          </p>
        </div>
        <LogoutButton label="Tela de seleção" />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <form
          onSubmit={handleSaveProfile}
          className="rounded-3xl border border-border bg-surface p-6 shadow-card"
        >
          <div className="flex items-center gap-2 text-primary">
            <UserCog className="h-5 w-5" />
            <h2 className="font-display text-lg font-bold text-ink">
              Meu perfil
            </h2>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink-muted">
                Nome
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="mt-1.5 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-muted">
                Curso / Trilha principal
              </label>
              <input
                type="text"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                required
                className="mt-1.5 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-muted">
                Meta diária de estudo (minutos)
              </label>
              <input
                type="number"
                min={10}
                max={600}
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          {profileFeedback && (
            <p className="mt-3 text-xs font-semibold text-primary">
              {profileFeedback}
            </p>
          )}

          <button
            type="submit"
            disabled={savingProfile}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Salvar perfil</span>
          </button>
        </form>

        <div className="flex flex-col gap-6">
          <div className="rounded-3xl border border-border bg-surface p-6 shadow-card">
            <div className="flex items-center gap-2 text-accent">
              <ArrowLeftRight className="h-5 w-5" />
              <h2 className="font-display text-lg font-bold text-ink">
                Troca rápida de perfil
              </h2>
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              {allProfiles.map((item) => {
                const isCurrent = item.id === profile.id;
                const isViolet = item.accent === "violet";
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isCurrent || Boolean(switchingId)}
                    onClick={() => handleQuickSwitch(item.id)}
                    className={`flex items-center justify-between rounded-2xl border p-3 text-left transition-colors ${
                      isCurrent
                        ? "border-primary/50 bg-primary-soft/50"
                        : "border-border bg-surface-elevated hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white ${
                          isViolet
                            ? "bg-gradient-to-br from-accent to-primary"
                            : "bg-gradient-to-br from-primary to-accent"
                        }`}
                      >
                        {item.name.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink">
                          {item.name}
                        </p>
                        <p className="truncate text-xs text-ink-muted">
                          {item.course}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 text-xs font-bold text-primary">
                      {switchingId === item.id
                        ? "Trocando..."
                        : isCurrent
                        ? "Ativo"
                        : "Entrar"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-surface p-6 shadow-card">
            <div className="flex items-center gap-2 text-primary">
              <Sparkles className="h-5 w-5" />
              <h2 className="font-display text-lg font-bold text-ink">
                Inteligência Artificial (Backend)
              </h2>
            </div>

            <div className="mt-3 flex items-center gap-2 text-sm">
              <CheckCircle2
                className={`h-4 w-4 ${
                  aiConfigured ? "text-success" : "text-warning"
                }`}
              />
              <span className="font-medium text-ink">
                Provedor: <span className="font-mono text-xs">{aiProvider}</span> · Modelo:{" "}
                <span className="font-mono text-xs">{aiModel}</span>
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              {aiConfigured
                ? "GEMINI_API_KEY configurada no servidor com segurança."
                : "Defina GEMINI_API_KEY no arquivo .env.local para habilitar análise de materiais, geração de simulados e flashcards com IA."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
