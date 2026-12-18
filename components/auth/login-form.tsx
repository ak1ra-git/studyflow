"use client";

import { ArrowRight, Loader2, Plus, Sparkles, UserPlus, X } from "lucide-react";
import { motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { APP_NAME } from "@/lib/constants";

export interface ProfileOption {
  id: string;
  name: string;
  course: string;
  accent: "blue" | "violet";
}

interface LoginFormProps {
  profiles: ProfileOption[];
  nextPath: string;
}

export function LoginForm({ profiles: initialProfiles, nextPath }: LoginFormProps) {
  const [profiles, setProfiles] = useState<ProfileOption[]>(initialProfiles);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCourse, setNewCourse] = useState("");
  const [creating, setCreating] = useState(false);

  async function enterProfile(profileId: string) {
    if (loadingId) return;
    setLoadingId(profileId);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setErrorMessage(data.error ?? "Não foi possível entrar neste perfil.");
        setLoadingId(null);
        return;
      }

      const safeNext =
        nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";
      window.location.replace(safeNext);
    } catch {
      setErrorMessage("Erro de rede ao tentar entrar. Tente novamente.");
      setLoadingId(null);
    }
  }

  async function handleCreateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newName.trim() || !newCourse.trim()) return;

    setCreating(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/auth/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          course: newCourse.trim(),
          accent: profiles.length % 2 === 0 ? "blue" : "violet",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        profile?: ProfileOption;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.profile) {
        setErrorMessage(data.error ?? "Não foi possível criar o perfil.");
        setCreating(false);
        return;
      }

      setProfiles((prev) => [...prev, data.profile!]);
      setShowCreate(false);
      setNewName("");
      setNewCourse("");
      setCreating(false);
      await enterProfile(data.profile.id);
    } catch {
      setErrorMessage("Erro de rede ao criar perfil.");
      setCreating(false);
    }
  }

  return (
    <div className="animate-sf-fade-up flex flex-col gap-6">
      <div className="text-center">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-bold text-ink shadow-card">
          <Sparkles className="h-3.5 w-3.5" />
          <span>{APP_NAME}</span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-bold text-ink md:text-3xl">
          Quem está estudando?
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Toque no seu perfil para entrar direto no seu espaço.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-center text-xs font-semibold text-danger"
        >
          {errorMessage}
        </div>
      )}

      {profiles.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-6 text-center shadow-card">
          <p className="font-display text-lg font-bold text-ink">
            Nenhum perfil encontrado ainda
          </p>
          <p className="mt-1.5 text-sm text-ink-muted">
            Crie seu primeiro perfil abaixo ou rode{" "}
            <code className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-xs text-ink">
              npm run db:seed
            </code>{" "}
            para gerar os perfis iniciais.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {profiles.map((profile, idx) => {
            const isLoading = loadingId === profile.id;
            const isInverted = idx % 2 === 1;

            return (
              <motion.button
                key={profile.id}
                type="button"
                disabled={Boolean(loadingId)}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => enterProfile(profile.id)}
                className="group relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border border-border bg-surface p-6 text-center shadow-card transition-colors hover:border-line-strong disabled:opacity-60"
              >
                <div
                  className={`flex h-16 w-16 items-center justify-center rounded-2xl text-2xl font-bold transition-transform duration-200 group-hover:scale-105 ${
                    isInverted
                      ? "border border-border bg-surface-elevated text-ink"
                      : "bg-primary text-on-primary"
                  }`}
                >
                  {isLoading ? (
                    <Loader2 className="h-7 w-7 animate-spin" />
                  ) : (
                    profile.name.slice(0, 1).toUpperCase()
                  )}
                </div>

                <div className="mt-4 w-full">
                  <h2 className="truncate font-display text-xl font-bold text-ink">
                    {profile.name}
                  </h2>
                  <span className="mt-1.5 inline-block max-w-full truncate rounded-full border border-border bg-surface-elevated px-3 py-1 text-xs font-semibold text-ink-muted">
                    {profile.course}
                  </span>
                </div>

                <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-ink-muted transition-colors group-hover:text-ink">
                  <span>{isLoading ? "Entrando..." : "Entrar"}</span>
                  {!isLoading && (
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
      )}

      {!showCreate ? (
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="sf-btn mx-auto inline-flex items-center gap-2 rounded-xl border border-dashed border-border bg-surface px-4 py-2.5 text-xs font-semibold text-ink-muted hover:border-line-strong hover:text-ink"
        >
          <Plus className="h-4 w-4" />
          <span>Adicionar novo perfil</span>
        </button>
      ) : (
        <form
          onSubmit={handleCreateProfile}
          className="animate-sf-pop rounded-2xl border border-border bg-surface p-5 shadow-card"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-ink">
              <UserPlus className="h-4 w-4" />
              <span>Novo perfil</span>
            </div>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              aria-label="Fechar"
              className="rounded-lg p-1 text-ink-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nome (ex.: Mateus)"
              required
              minLength={2}
              className="rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
            />
            <input
              type="text"
              value={newCourse}
              onChange={(e) => setNewCourse(e.target.value)}
              placeholder="Curso (ex.: Biomedicina)"
              required
              minLength={2}
              className="rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
            />
          </div>

          <div className="mt-3 flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="sf-btn inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary disabled:opacity-50"
            >
              {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Criar e entrar</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
