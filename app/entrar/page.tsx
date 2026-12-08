import { asc } from "drizzle-orm";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { LoginForm, type ProfileOption } from "@/components/auth/login-form";
import { BrandLogo } from "@/components/layout/brand-logo";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { profiles } from "@/lib/db/schema";

interface EntrarPageProps {
  searchParams: Promise<{ next?: string }>;
}

async function EntrarContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  await connection();

  try {
    const activeProfile = await getCurrentProfile();
    if (activeProfile) {
      redirect("/");
    }
  } catch {
    // Se o banco ainda não estiver conectado, exibe a orientação abaixo.
  }

  const params = await searchParams;
  const nextPath = typeof params.next === "string" ? params.next : "/";

  let profileRows: ProfileOption[] = [];
  let dbError: string | null = null;

  try {
    const db = getDb();
    profileRows = await db
      .select({
        id: profiles.id,
        name: profiles.name,
        course: profiles.course,
        accent: profiles.accent,
      })
      .from(profiles)
      .orderBy(asc(profiles.createdAt));
  } catch (error) {
    dbError =
      error instanceof Error
        ? error.message
        : "Não foi possível conectar ao PostgreSQL.";
  }

  if (dbError) {
    return (
      <section className="rounded-3xl border border-border bg-surface p-6 shadow-card">
        <h1 className="font-display text-xl font-bold text-primary">
          Banco PostgreSQL aguardando conexão
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">{dbError}</p>
        <p className="mt-3 text-xs text-ink-muted">
          Suba o banco com{" "}
          <code className="rounded bg-primary-soft px-1.5 py-0.5 font-mono text-primary">
            docker compose up -d
          </code>{" "}
          e execute{" "}
          <code className="rounded bg-primary-soft px-1.5 py-0.5 font-mono text-primary">
            npm run db:migrate
          </code>{" "}
          e{" "}
          <code className="rounded bg-primary-soft px-1.5 py-0.5 font-mono text-primary">
            npm run db:seed
          </code>
          .
        </p>
      </section>
    );
  }

  return <LoginForm profiles={profileRows} nextPath={nextPath} />;
}

export default function EntrarPage({ searchParams }: EntrarPageProps) {
  return (
    <div className="mx-auto flex w-full max-w-[540px] flex-col gap-6 py-4 md:py-12">
      <div className="hidden justify-center md:flex">
        <BrandLogo size="lg" stacked showTagline />
      </div>
      <Suspense
        fallback={
          <div className="h-72 animate-pulse rounded-3xl border border-border bg-surface p-6 shadow-card" />
        }
      >
        <EntrarContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
