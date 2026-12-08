# StudyFlow

> **Learn. Practice. Evolve.**

Plataforma pessoal inteligente de estudos para organizar semestres, disciplinas, materiais acadêmicos, simulados e flashcards — com seletor rápido de perfil (estilo Xbox/PS) e integração com Google Gemini no backend.

## Stack

- **Framework:** Next.js 16 (App Router, `proxy.ts`, Turbopack) + React 19 + TypeScript estrito
- **Estilo:** Tailwind CSS v4 + `next-themes` (tema escuro azul-marinho padrão) + Lucide React + `motion` + `canvas-confetti`
- **Banco de Dados:** PostgreSQL (Neon em produção / Docker local) + Drizzle ORM + `drizzle-kit`
- **IA:** Interface multi-provedor no backend + Google Gemini API (`@google/genai`)
- **Deploy:** Vercel + Neon

---

## Variáveis de ambiente

Copie `.env.example` para `.env.local` e configure:

- `DATABASE_URL`: connection string do PostgreSQL na **Neon** (`?sslmode=require`) ou local.
- `SESSION_SECRET`: segredo aleatório com **pelo menos 32 caracteres** (obrigatório em produção). Gere com:
  ```bash
  openssl rand -base64 32
  ```
- `GEMINI_API_KEY`: chave da Google Gemini API (mantida apenas no servidor).
- `GEMINI_MODEL`: modelo padrão (`gemini-3.5-flash-lite`).
- `STORAGE_PROVIDER`: em produção/Vercel usa automaticamente `database` (salva os arquivos enviados no PostgreSQL); localmente pode usar `local` (`./storage/uploads`).

---

## Checklist de deploy (Neon + Vercel)

1. **Criar banco na Neon:** crie um projeto na Neon (ex.: `studyflow`) e copie a `DATABASE_URL` (**Connection string** com `?sslmode=require`).
2. **Aplicar migrações e criar os perfis iniciais no banco da Neon ANTES de publicar:**
   ```powershell
   $env:DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require"
   npm run db:migrate
   npm run db:seed
   ```
3. **Subir o código para o GitHub** (ex.: `studyflow`) e importar o repositório na **Vercel**.
4. **Configurar Environment Variables na Vercel (Settings → Environment Variables):**
   - `DATABASE_URL` (string da Neon)
   - `SESSION_SECRET` (segredo de 32+ caracteres)
   - `GEMINI_API_KEY` (sua chave do Google AI Studio)
   - `GEMINI_MODEL` (`gemini-3.5-flash-lite`)
5. **Deploy:** clique em **Deploy** na Vercel. Ao abrir `https://seu-projeto.vercel.app`, você cairá direto na tela de seleção de perfil (**Mateus · Engenharia de Software** / **Henya · Biomedicina**).

---

## Desenvolvimento local com Docker

```powershell
docker compose up -d
npm install
npm run db:migrate
npm run db:seed
npm run dev
```
