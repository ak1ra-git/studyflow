import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-3xl border border-border bg-surface p-8 text-center shadow-card">
      <span className="font-mono text-xs font-bold text-primary">404</span>
      <h1 className="mt-2 font-display text-2xl font-bold text-ink">
        Página não encontrada
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        O endereço acessado não existe ou foi movido.
      </p>
      <Link
        href="/"
        className="mt-5 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white"
      >
        Voltar ao início
      </Link>
    </div>
  );
}
