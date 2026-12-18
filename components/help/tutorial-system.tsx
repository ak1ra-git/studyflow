"use client";

import {
  BookOpenCheck,
  CheckCircle2,
  FileText,
  GraduationCap,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Lightbulb,
  NotebookTabs,
  Sparkles,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useState } from "react";

interface GuideEntry {
  key: string;
  title: string;
  summary: string;
  steps: string[];
  tips: string[];
}

const GUIDES: GuideEntry[] = [
  {
    key: "/",
    title: "Dashboard & KPIs",
    summary:
      "Aqui você acompanha suas médias, taxa de acertos nos simulados, revisões pendentes e o ritmo da semana.",
    steps: [
      "Confira os 4 KPIs no topo: Média Geral das notas, Taxa de Acertos, Revisões pendentes e Progresso do semestre.",
      "Use o Timer Pomodoro no cabeçalho para focar 25 minutos sem distrações.",
      "Clique em qualquer disciplina ou avaliação para ir direto ao conteúdo.",
    ],
    tips: [
      "O botão '?' no topo sempre abre o tutorial específico da tela onde você está.",
      "Você pode alternar entre modo claro (branco/preto) e modo escuro no ícone do sol/lua.",
    ],
  },
  {
    key: "/academico",
    title: "Acadêmico (Semestres, Matérias e Provas)",
    summary:
      "Organize sua faculdade por períodos para não misturar conteúdos de semestres diferentes.",
    steps: [
      "Crie ou selecione o período atual (ex.: 2026.2) nos botões do topo.",
      "Adicione suas disciplinas com nome, código e professor.",
      "Cadastre provas e trabalhos com data e conteúdos cobrados.",
    ],
    tips: [
      "Clicar no status de uma avaliação avança entre Agendada → Estudando → Concluída.",
      "As avaliações criadas aqui aparecem automaticamente na Central de Notas para você lançar a nota depois.",
    ],
  },
  {
    key: "/notas",
    title: "Central de Notas (Boletim + Caderno)",
    summary:
      "Reúne dois controles em um só lugar: suas notas/médias das avaliações e seu caderno rápido de anotações.",
    steps: [
      "Na aba 'Boletim & Médias', clique em 'Lançar nota' em qualquer avaliação para registrar nota e peso.",
      "A média ponderada por disciplina e sua Média Geral são recalculadas na hora.",
      "Na aba 'Caderno de Anotações', escreva resumos rápidos vinculados a uma matéria.",
    ],
    tips: [
      "Pesos aceitam números (ex.: 2) ou porcentagem (ex.: 40%). Sem peso informado, o cálculo usa média simples.",
      "As anotações criadas no Caderno também ficam disponíveis na Biblioteca para gerar simulados e flashcards com IA.",
    ],
  },
  {
    key: "/biblioteca",
    title: "Biblioteca de Materiais & IA",
    summary:
      "Guarde PDFs, slides, arquivos Word (.docx) e anotações. O sistema extrai o texto para consulta e uso pela IA.",
    steps: [
      "Clique em 'Enviar arquivo' para subir um PDF, Word ou texto, escolhendo a disciplina.",
      "Clique no ícone do olho para abrir o documento e ler o texto extraído.",
      "Dentro da visualização, clique em 'Analisar com IA' para gerar tópicos, resumo e conceitos-chave.",
    ],
    tips: [
      "Arquivos em PDF com texto selecionável, .docx e .txt/.md funcionam melhor para a IA.",
      "Se um slide estiver em imagem/PDF escaneado, crie uma anotação complementar para a IA ler.",
    ],
  },
  {
    key: "/simulados",
    title: "Simulados (Modo Estudo vs Modo Prova)",
    summary:
      "Pratique questões geradas pela IA a partir dos seus materiais ou cadastradas manualmente.",
    steps: [
      "Clique em 'Gerar com IA', marque um ou mais materiais da Biblioteca e escolha quantidade e dificuldade.",
      "Escolha 'Modo Estudo' para treinar com explicação imediata a cada questão.",
      "Escolha 'Modo Prova' para simular uma prova real com cronômetro e gabarito só no final.",
    ],
    tips: [
      "No Modo Estudo, acertar pulsa em verde e errar mostra na hora o porquê.",
      "Você pode refazer qualquer simulado quantas vezes quiser alternando entre Estudo e Prova.",
    ],
  },
  {
    key: "/flashcards",
    title: "Flashcards & Revisão Espaçada",
    summary:
      "Memorize conceitos com cartões frente/verso que voltam automaticamente no intervalo ideal.",
    steps: [
      "Crie um baralho manual ou clique em 'Gerar com IA' usando seus materiais.",
      "Toque no cartão para girar em 3D e revelar a resposta no verso.",
      "Avalie seu domínio: arraste para a esquerda (Não sei), direita (Sei) ou use os 3 botões abaixo.",
    ],
    tips: [
      "'Não sei' agenda o cartão para voltar em 10 minutos; 'Tenho dúvida' em 1 dia; 'Sei' aumenta o intervalo progressivamente.",
    ],
  },
  {
    key: "/configuracoes",
    title: "Perfil & Troca Rápida",
    summary:
      "Edite seu nome, curso, meta diária de estudo ou alterne rapidamente para outro perfil.",
    steps: [
      "Altere seus dados e clique em 'Salvar perfil'.",
      "Use 'Troca rápida de perfil' para alternar entre você e a Henya em 1 clique.",
    ],
    tips: [
      "Cada perfil tem suas próprias disciplinas, materiais, notas, simulados e flashcards totalmente separados.",
    ],
  },
];

function matchGuide(pathname: string): GuideEntry {
  if (pathname === "/") return GUIDES[0];
  return (
    GUIDES.find((g) => g.key !== "/" && pathname.startsWith(g.key)) ??
    GUIDES[0]
  );
}

function guideIcon(key: string) {
  switch (key) {
    case "/academico":
      return <GraduationCap className="h-4 w-4" />;
    case "/notas":
      return <NotebookTabs className="h-4 w-4" />;
    case "/biblioteca":
      return <FileText className="h-4 w-4" />;
    case "/simulados":
      return <BookOpenCheck className="h-4 w-4" />;
    case "/flashcards":
      return <Layers className="h-4 w-4" />;
    default:
      return <LayoutDashboard className="h-4 w-4" />;
  }
}

export function TutorialTrigger() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const currentRouteGuide = matchGuide(pathname);
  const activeGuide =
    GUIDES.find((g) => g.key === selectedKey) ?? currentRouteGuide;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSelectedKey(currentRouteGuide.key);
          setOpen(true);
        }}
        className="sf-btn inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink hover:border-line-strong"
      >
        <HelpCircle className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Como usar</span>
      </button>

      <AnimatePresence>
        {open && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Guia rápido do StudyFlow"
            className="fixed inset-0 z-50 flex items-end justify-end bg-black/50 backdrop-blur-xs sm:items-stretch"
          >
            <div
              className="fixed inset-0"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: "100%", opacity: 0.5 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: "100%", opacity: 0.5 }}
              transition={{ duration: 0.24, ease: [0.215, 0.61, 0.355, 1] }}
              className="relative z-10 flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-border bg-surface shadow-card sm:max-h-dvh sm:max-w-md sm:rounded-none sm:border-t-0 sm:border-l"
            >
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-ink" />
                  <h2 className="font-display text-base font-bold text-ink">
                    Guia rápido do StudyFlow
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Fechar guia"
                  className="sf-btn rounded-lg p-1.5 text-ink-muted hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Seletor de tópico */}
              <div className="flex gap-1.5 overflow-x-auto border-b border-border px-5 py-3">
                {GUIDES.map((g) => {
                  const active = g.key === activeGuide.key;
                  return (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => setSelectedKey(g.key)}
                      className={`sf-btn inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                        active
                          ? "border-primary bg-primary text-on-primary"
                          : "border-border bg-surface-elevated text-ink-muted hover:text-ink"
                      }`}
                    >
                      {guideIcon(g.key)}
                      <span>
                        {g.key === "/"
                          ? "Início"
                          : g.title.split(" ")[0]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                <div>
                  <span className="font-mono text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                    {activeGuide.key === currentRouteGuide.key
                      ? "Tela atual"
                      : "Tutorial"}
                  </span>
                  <h3 className="mt-1 font-display text-lg font-bold text-ink">
                    {activeGuide.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                    {activeGuide.summary}
                  </p>
                </div>

                <div className="space-y-2.5">
                  <p className="font-mono text-[11px] font-bold tracking-wider text-ink uppercase">
                    Passo a passo
                  </p>
                  {activeGuide.steps.map((step, i) => (
                    <div
                      key={step}
                      className="flex items-start gap-3 rounded-xl border border-border bg-surface-elevated p-3"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary font-mono text-xs font-bold text-on-primary">
                        {i + 1}
                      </span>
                      <p className="text-xs leading-relaxed text-ink">{step}</p>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 rounded-2xl border border-border bg-surface-elevated p-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
                    <Lightbulb className="h-4 w-4" />
                    <span>Dicas práticas</span>
                  </div>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-ink-muted">
                    {activeGuide.tips.map((tip) => (
                      <li key={tip} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
