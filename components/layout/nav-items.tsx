import {
  BookOpenCheck,
  FileText,
  GraduationCap,
  Layers,
  LayoutDashboard,
  NotebookTabs,
  Settings,
} from "lucide-react";

export type NavKey =
  | "dashboard"
  | "academic"
  | "notes"
  | "library"
  | "exams"
  | "flashcards"
  | "settings";

export interface NavItem {
  key: NavKey;
  label: string;
  mobileLabel?: string;
  href: string;
}

export const NAV_ITEMS: NavItem[] = [
  { key: "dashboard", label: "Dashboard", mobileLabel: "Início", href: "/" },
  { key: "academic", label: "Acadêmico", href: "/academico" },
  { key: "notes", label: "Central de Notas", mobileLabel: "Notas", href: "/notas" },
  { key: "library", label: "Biblioteca", href: "/biblioteca" },
  { key: "exams", label: "Simulados", href: "/simulados" },
  { key: "flashcards", label: "Flashcards", href: "/flashcards" },
  {
    key: "settings",
    label: "Configurações",
    mobileLabel: "Config",
    href: "/configuracoes",
  },
];

export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function renderNavIcon(key: NavKey, active: boolean) {
  const className = `h-4.5 w-4.5 transition-transform ${
    active ? "scale-105" : ""
  }`;

  switch (key) {
    case "dashboard":
      return <LayoutDashboard className={className} />;
    case "academic":
      return <GraduationCap className={className} />;
    case "notes":
      return <NotebookTabs className={className} />;
    case "library":
      return <FileText className={className} />;
    case "exams":
      return <BookOpenCheck className={className} />;
    case "flashcards":
      return <Layers className={className} />;
    case "settings":
      return <Settings className={className} />;
  }
}
