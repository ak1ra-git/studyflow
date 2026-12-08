"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";

interface LogoutButtonProps {
  label?: string;
  className?: string;
}

export function LogoutButton({
  label = "Trocar perfil / Sair",
  className = "",
}: LogoutButtonProps) {
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.replace("/entrar");
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-danger/50 hover:text-danger disabled:opacity-60 ${className}`}
    >
      <LogOut className="h-4 w-4" />
      <span>{loading ? "Saindo..." : label}</span>
    </button>
  );
}
