import { existsSync } from "node:fs";
import { resolve } from "node:path";

const envLocalPath = resolve(process.cwd(), ".env.local");
const envPath = resolve(process.cwd(), ".env");

if (existsSync(envLocalPath)) {
  process.loadEnvFile(envLocalPath);
} else if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { profiles, semesters, subjects } from "@/lib/db/schema";

const INITIAL_PROFILES = [
  {
    slug: "mateus-eng-software",
    name: "Mateus",
    course: "Engenharia de Software",
    accent: "blue" as const,
    dailyGoalMinutes: 60,
  },
  {
    slug: "henya-biomedicina",
    name: "Henya",
    course: "Biomedicina",
    accent: "violet" as const,
    dailyGoalMinutes: 60,
  },
];

async function seedAcademicForProfile(
  profileId: string,
  slug: string
) {
  const db = getDb();
  const existing = await db
    .select({ id: semesters.id })
    .from(semesters)
    .where(eq(semesters.profileId, profileId))
    .limit(1);

  if (existing.length > 0) return;

  const [sem] = await db
    .insert(semesters)
    .values({
      profileId,
      academicYear: 2026,
      name: "2026.2",
      type: "academic",
      isCurrent: true,
    })
    .returning();

  const starterSubjects =
    slug === "mateus-eng-software"
      ? [
          {
            name: "Arquitetura de Software",
            code: "ESW-401",
            color: "#3B82F6",
            description: "Padrões arquiteturais, escalabilidade e microserviços.",
          },
          {
            name: "Banco de Dados Avançado",
            code: "ESW-402",
            color: "#06B6D4",
            description: "Modelagem relacional, índices, transações e tuning PostgreSQL.",
          },
        ]
      : [
          {
            name: "Hematologia Clínica",
            code: "BIO-301",
            color: "#8B5CF6",
            description: "Série vermelha, série branca, hemostasia e interpretação de hemograma.",
          },
          {
            name: "Microbiologia Médica",
            code: "BIO-302",
            color: "#10B981",
            description: "Bacteriologia, micologia, virologia e diagnóstico laboratorial.",
          },
        ];

  await db.insert(subjects).values(
    starterSubjects.map((s) => ({
      profileId,
      semesterId: sem.id,
      name: s.name,
      code: s.code,
      color: s.color,
      description: s.description,
      progressPercent: 0,
    }))
  );
}

async function seed() {
  const db = getDb();

  await db
    .insert(profiles)
    .values(INITIAL_PROFILES)
    .onConflictDoNothing({ target: profiles.slug });

  const allProfiles = await db.select().from(profiles);
  for (const profile of allProfiles) {
    await seedAcademicForProfile(profile.id, profile.slug);
  }

  console.log(
    "Perfis prontos:",
    allProfiles.map((p) => `${p.name} (${p.course})`).join(", ")
  );
}

seed()
  .then(() => {
    console.log("Seed concluído com sucesso.");
    process.exit(0);
  })
  .catch((error) => {
    console.error("Erro ao executar seed:", error);
    process.exit(1);
  });
