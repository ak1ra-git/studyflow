"use client";

import {
  BookOpen,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Filter,
  Loader2,
  NotebookPen,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import type { MaterialAnalysisOutput } from "@/lib/ai/prompts";
import { PageTip } from "@/components/help/page-tip";
import {
  CountUp,
  EmptyState,
  GlowCard,
  StaggerGrid,
  StaggerItem,
} from "@/components/ui/motion-primitives";
import type {
  AssessmentRecord,
  SemesterRecord,
  SubjectRecord,
} from "@/lib/academic/queries";
import type { MaterialListItem, MaterialRecord } from "@/lib/library/queries";

const CATEGORY_LABEL: Record<MaterialRecord["category"], string> = {
  pdf: "PDF",
  slides: "Slides",
  document: "Documento Word",
  exercise_list: "Lista de Exercícios",
  past_exam: "Prova Antiga",
  notes: "Anotações",
  other: "Outro",
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function LibraryView({
  initialMaterials,
  semesters,
  subjects,
  assessments,
  profileCourse,
}: {
  initialMaterials: MaterialListItem[];
  semesters: SemesterRecord[];
  subjects: SubjectRecord[];
  assessments: AssessmentRecord[];
  profileCourse: string;
}) {
  const [items, setItems] = useState<MaterialListItem[]>(initialMaterials);
  const [search, setSearch] = useState("");
  const [filterSubjectId, setFilterSubjectId] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");

  const [modalMode, setModalMode] = useState<"upload" | "note" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Upload / Note form state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<MaterialRecord["category"]>("pdf");
  const [semesterId, setSemesterId] = useState(
    semesters.find((s) => s.isCurrent)?.id ?? semesters[0]?.id ?? ""
  );
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [assessmentId, setAssessmentId] = useState("");
  const [noteContent, setNoteContent] = useState("");

  // Preview modal state
  const [previewItem, setPreviewItem] = useState<{
    meta: MaterialListItem;
    fullText: string | null;
    loading: boolean;
    analysis: MaterialAnalysisOutput | null;
    analyzing: boolean;
    aiError: string | null;
  } | null>(null);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filterSubjectId !== "all" && item.subjectId !== filterSubjectId) {
        return false;
      }
      if (filterCategory !== "all" && item.category !== filterCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.fileName.toLowerCase().includes(q) ||
        (item.subjectName?.toLowerCase().includes(q) ?? false) ||
        (item.extractedTextPreview?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, search, filterSubjectId, filterCategory]);

  const extractedCount = items.filter(
    (i) => i.extractionStatus === "completed"
  ).length;

  async function refreshList() {
    const res = await fetch("/api/materials");
    if (res.ok) {
      const data = (await res.json()) as {
        ok: boolean;
        materials: MaterialListItem[];
      };
      if (data.ok) setItems(data.materials);
    }
  }

  async function handleUploadSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setError("Selecione um arquivo para enviar.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (title.trim()) formData.append("title", title.trim());
      formData.append("category", category);
      if (semesterId) formData.append("semesterId", semesterId);
      if (subjectId) formData.append("subjectId", subjectId);
      if (assessmentId) formData.append("assessmentId", assessmentId);

      const res = await fetch("/api/materials", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Erro ao enviar material.");
        setSubmitting(false);
        return;
      }

      setSelectedFile(null);
      setTitle("");
      setAssessmentId("");
      setModalMode(null);
      await refreshList();
    } catch {
      setError("Erro de rede durante o upload.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleNoteSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category: "notes",
          semesterId: semesterId || null,
          subjectId: subjectId || null,
          assessmentId: assessmentId || null,
          content: noteContent.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Erro ao salvar anotação.");
        setSubmitting(false);
        return;
      }

      setTitle("");
      setNoteContent("");
      setAssessmentId("");
      setModalMode(null);
      await refreshList();
    } catch {
      setError("Erro de rede ao salvar anotação.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleOpenPreview(item: MaterialListItem) {
    setPreviewItem({
      meta: item,
      fullText: null,
      loading: true,
      analysis: null,
      analyzing: false,
      aiError: null,
    });
    try {
      const [matRes, aiRes] = await Promise.all([
        fetch(`/api/materials/${item.id}`),
        fetch(`/api/ai/analyze-material?materialId=${item.id}`),
      ]);

      let fullText: string | null = item.extractedTextPreview;
      if (matRes.ok) {
        const data = (await matRes.json()) as {
          ok: boolean;
          material?: { extractedText?: string | null };
        };
        fullText = data.material?.extractedText ?? null;
      }

      let analysis: MaterialAnalysisOutput | null = null;
      if (aiRes.ok) {
        const aiData = (await aiRes.json()) as {
          ok: boolean;
          analysis?: { outputJson?: MaterialAnalysisOutput } | null;
        };
        analysis = aiData.analysis?.outputJson ?? null;
      }

      setPreviewItem({
        meta: item,
        fullText,
        loading: false,
        analysis,
        analyzing: false,
        aiError: null,
      });
      return;
    } catch {
      // fallback
    }
    setPreviewItem({
      meta: item,
      fullText: item.extractedTextPreview,
      loading: false,
      analysis: null,
      analyzing: false,
      aiError: null,
    });
  }

  async function handleRunAnalysis(materialId: string) {
    setPreviewItem((prev) =>
      prev ? { ...prev, analyzing: true, aiError: null } : prev
    );

    try {
      const res = await fetch("/api/ai/analyze-material", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ materialId }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        analysis?: { outputJson?: MaterialAnalysisOutput };
      };

      if (!res.ok || !data.ok || !data.analysis?.outputJson) {
        setPreviewItem((prev) =>
          prev
            ? {
                ...prev,
                analyzing: false,
                aiError: data.error ?? "Não foi possível analisar com IA.",
              }
            : prev
        );
        return;
      }

      setPreviewItem((prev) =>
        prev
          ? {
              ...prev,
              analyzing: false,
              analysis: data.analysis!.outputJson!,
              aiError: null,
            }
          : prev
      );
    } catch {
      setPreviewItem((prev) =>
        prev
          ? {
              ...prev,
              analyzing: false,
              aiError: "Erro de rede ao consultar o servidor de IA.",
            }
          : prev
      );
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/materials/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((m) => m.id !== id));
      if (previewItem?.meta.id === id) setPreviewItem(null);
    }
  }

  const availableAssessments = subjectId
    ? assessments.filter((a) => a.subjectId === subjectId)
    : assessments;

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-3 py-1 font-mono text-[11px] font-semibold text-ink-muted">
              <FileText className="h-3.5 w-3.5" />
              <span>{profileCourse}</span>
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold text-ink md:text-3xl">
              Biblioteca de Materiais
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Centralize PDFs, slides, documentos Word, listas, provas antigas e anotações com extração automática de texto.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setCategory("notes");
                setModalMode("note");
              }}
              className="sf-btn inline-flex items-center gap-1.5 rounded-2xl border border-border bg-surface-elevated px-4 py-2.5 text-xs font-bold text-ink hover:border-accent/50"
            >
              <NotebookPen className="h-4 w-4 text-ink-muted" />
              <span>Nova anotação</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setCategory("pdf");
                setModalMode("upload");
              }}
              className="sf-btn inline-flex items-center gap-1.5 rounded-2xl bg-primary px-4 py-2.5 text-xs font-bold text-on-primary shadow-sm"
            >
              <UploadCloud className="h-4 w-4" />
              <span>Enviar arquivo</span>
            </button>
          </div>
        </div>

        {/* Busca e filtros */}
        <div className="mt-5 grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por título, matéria ou conteúdo..."
              className="w-full rounded-xl border border-border bg-surface-elevated py-2.5 pr-3 pl-9 text-xs text-ink placeholder:text-ink-muted focus:border-primary focus:outline-none"
            />
          </div>

          <div className="relative">
            <Filter className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <select
              value={filterSubjectId}
              onChange={(e) => setFilterSubjectId(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface-elevated py-2.5 pr-3 pl-9 text-xs text-ink focus:border-primary focus:outline-none"
            >
              <option value="all">Todas as disciplinas</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-xs text-ink focus:border-primary focus:outline-none"
          >
            <option value="all">Todas as categorias</option>
            {Object.entries(CATEGORY_LABEL).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </section>

      <PageTip
        storageKey="biblioteca"
        title="Como usar a Biblioteca"
        description="Envie PDFs com texto selecionável, arquivos Word (.docx) ou anotações. Depois clique no ícone do olho para ler o conteúdo e usar 'Analisar com IA' para gerar resumo e conceitos-chave."
      />

      <StaggerGrid className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
        <StaggerItem>
          <GlowCard className="p-4">
            <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
              Total de materiais
            </p>
            <p className="mt-1.5 text-2xl font-bold text-ink">
              <CountUp value={items.length} />
            </p>
          </GlowCard>
        </StaggerItem>
        <StaggerItem>
          <GlowCard accentColor="#10B981" className="p-4">
            <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
              Prontos para IA
            </p>
            <p className="mt-1.5 text-2xl font-bold text-ink">
              <CountUp value={extractedCount} />
            </p>
          </GlowCard>
        </StaggerItem>
        <StaggerItem className="col-span-2 sm:col-span-1">
          <GlowCard accentColor="#8B5CF6" className="p-4">
            <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
              Filtrados agora
            </p>
            <p className="mt-1.5 text-2xl font-bold text-ink">
              <CountUp value={filteredItems.length} />
            </p>
          </GlowCard>
        </StaggerItem>
      </StaggerGrid>

      {filteredItems.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-7 w-7" />}
          title="Nenhum material encontrado"
          description="Envie PDFs, slides, documentos Word, provas antigas ou crie anotações para estudar e gerar simulados com inteligência artificial."
          action={
            <button
              type="button"
              onClick={() => setModalMode("upload")}
              className="sf-btn inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary"
            >
              <Plus className="h-4 w-4" />
              <span>Enviar primeiro material</span>
            </button>
          }
        />
      ) : (
        <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <StaggerItem key={item.id}>
              <GlowCard
                accentColor={item.subjectColor ?? "#3B82F6"}
                className="flex h-full flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-muted">
                      {CATEGORY_LABEL[item.category]}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenPreview(item)}
                        aria-label={`Visualizar ${item.title}`}
                        className="sf-btn rounded-lg p-1.5 text-ink-muted hover:bg-primary-soft hover:text-ink"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <a
                        href={`/api/materials/${item.id}/file`}
                        aria-label={`Baixar ${item.title}`}
                        className="sf-btn rounded-lg p-1.5 text-ink-muted hover:bg-surface-elevated hover:text-ink"
                      >
                        <Download className="h-4 w-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        aria-label={`Excluir ${item.title}`}
                        className="sf-btn rounded-lg p-1.5 text-ink-muted hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <h3 className="mt-3 line-clamp-2 font-display text-base font-bold text-ink">
                    {item.title}
                  </h3>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {item.subjectName && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-elevated px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor: item.subjectColor ?? "#3B82F6",
                          }}
                        />
                        {item.subjectName}
                      </span>
                    )}
                    {item.assessmentTitle && (
                      <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted">
                        {item.assessmentTitle}
                      </span>
                    )}
                  </div>

                  {item.extractedTextPreview && (
                    <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-ink-muted">
                      {item.extractedTextPreview}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-[11px] text-ink-muted">
                  <span className="font-mono">{formatFileSize(item.fileSize)}</span>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      item.extractionStatus === "completed"
                        ? "text-success"
                        : "text-ink-muted"
                    }`}
                  >
                    <FileCheck2 className="h-3.5 w-3.5" />
                    {item.extractionStatus === "completed"
                      ? `${item.extractedWordCount} palavras`
                      : item.extractionStatus === "unsupported"
                      ? "Arquivo binário"
                      : "Sem texto extraído"}
                  </span>
                </div>
              </GlowCard>
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}

      {/* Modal de Upload ou Anotação */}
      {modalMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-3 backdrop-blur-xs sm:items-center"
        >
          <div className="animate-sf-pop max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-card">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-ink">
                {modalMode === "upload"
                  ? "Enviar material acadêmico"
                  : "Nova anotação de estudo"}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-xl p-1.5 text-ink-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <p className="mt-3 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-xs font-semibold text-danger">
                {error}
              </p>
            )}

            <form
              onSubmit={
                modalMode === "upload" ? handleUploadSubmit : handleNoteSubmit
              }
              className="mt-4 space-y-4"
            >
              {modalMode === "upload" && (
                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Arquivo (PDF, DOCX, slides, TXT, MD — máx. 25 MB)
                  </label>
                  <label className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-primary/40 bg-surface-elevated px-4 py-6 text-center transition-colors hover:border-primary">
                    <UploadCloud className="h-7 w-7 text-ink" />
                    <span className="mt-2 text-xs font-semibold text-ink">
                      {selectedFile
                        ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                        : "Toque para selecionar um arquivo"}
                    </span>
                    <input
                      type="file"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        setSelectedFile(file);
                        if (file && !title) {
                          setTitle(file.name.replace(/\.[^.]+$/, ""));
                        }
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-ink-muted">
                  Título do material
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: Aula 04 — Arquitetura Hexagonal"
                  required
                  className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Categoria
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as MaterialRecord["category"])
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                  >
                    {Object.entries(CATEGORY_LABEL).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Semestre / Período
                  </label>
                  <select
                    value={semesterId}
                    onChange={(e) => setSemesterId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                  >
                    <option value="">Sem vínculo</option>
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.academicYear} · {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Disciplina
                  </label>
                  <select
                    value={subjectId}
                    onChange={(e) => {
                      setSubjectId(e.target.value);
                      setAssessmentId("");
                    }}
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                  >
                    <option value="">Sem vínculo</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Avaliação (opcional)
                  </label>
                  <select
                    value={assessmentId}
                    onChange={(e) => setAssessmentId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                  >
                    <option value="">Nenhuma</option>
                    {availableAssessments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {modalMode === "note" && (
                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Conteúdo da anotação
                  </label>
                  <textarea
                    rows={7}
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    required
                    minLength={10}
                    placeholder="Cole seus resumos de aula, fórmulas ou trechos de estudo..."
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="sf-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-bold text-on-primary disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {modalMode === "upload" ? "Enviar e extrair texto" : "Salvar anotação"}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Visualização / Consulta */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-xs"
        >
          <div className="animate-sf-pop flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div className="min-w-0">
                <h3 className="truncate font-display text-lg font-bold text-ink">
                  {previewItem.meta.title}
                </h3>
                <p className="truncate font-mono text-xs text-ink-muted">
                  {previewItem.meta.fileName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {previewItem.meta.extractionStatus === "completed" && (
                  <button
                    type="button"
                    disabled={previewItem.analyzing}
                    onClick={() => handleRunAnalysis(previewItem.meta.id)}
                    className="sf-btn inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-on-primary disabled:opacity-50"
                  >
                    {previewItem.analyzing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {previewItem.analysis ? "Reanalisar" : "Analisar com IA"}
                    </span>
                  </button>
                )}
                <a
                  href={`/api/materials/${previewItem.meta.id}/file`}
                  className="sf-btn inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-ink"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Baixar</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="rounded-xl p-1.5 text-ink-muted hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {previewItem.loading ? (
                <div className="flex items-center justify-center py-12 text-ink-muted">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : (
                <div className="space-y-5">
                  {previewItem.aiError && (
                    <div className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-xs font-semibold text-danger">
                      {previewItem.aiError}
                    </div>
                  )}

                  {previewItem.analysis && (
                    <div className="space-y-4 rounded-2xl border border-primary/30 bg-surface-elevated p-5">
                      <div className="flex items-center gap-2 text-ink">
                        <Sparkles className="h-4 w-4" />
                        <span className="font-mono text-xs font-bold tracking-wider uppercase">
                          Análise Didática (Baseada no Material)
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {previewItem.analysis.topics.map((topic) => (
                          <span
                            key={topic}
                            className="rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-ink"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>

                      <p className="text-sm leading-relaxed whitespace-pre-line text-ink">
                        {previewItem.analysis.summary}
                      </p>

                      {previewItem.analysis.keyConcepts.length > 0 && (
                        <div className="space-y-2">
                          <p className="font-mono text-[11px] font-bold text-ink-muted uppercase">
                            Conceitos-chave
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {previewItem.analysis.keyConcepts.map((kc) => (
                              <div
                                key={kc.term}
                                className="rounded-xl border border-border bg-surface p-3"
                              >
                                <p className="text-xs font-bold text-ink">
                                  {kc.term}
                                </p>
                                <p className="mt-1 text-xs text-ink-muted">
                                  {kc.explanation}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {previewItem.analysis.studyTips.length > 0 && (
                        <div>
                          <p className="font-mono text-[11px] font-bold text-ink-muted uppercase">
                            Dicas de estudo
                          </p>
                          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-ink-muted">
                            {previewItem.analysis.studyTips.map((tip) => (
                              <li key={tip}>{tip}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {previewItem.analysis.complementaryKnowledge.length > 0 && (
                        <div className="rounded-xl border border-border bg-surface-elevated p-3.5">
                          <p className="font-mono text-[11px] font-bold text-ink-muted uppercase">
                            Conhecimento complementar (fora do material original)
                          </p>
                          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-ink">
                            {previewItem.analysis.complementaryKnowledge.map(
                              (note) => (
                                <li key={note}>{note}</li>
                              )
                            )}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {previewItem.meta.mimeType === "application/pdf" && (
                    <iframe
                      title={previewItem.meta.title}
                      src={`/api/materials/${previewItem.meta.id}/file?preview=1`}
                      className="h-[380px] w-full rounded-2xl border border-border bg-surface-elevated"
                    />
                  )}

                  <div>
                    <p className="font-mono text-xs font-bold tracking-wider text-ink uppercase">
                      Conteúdo extraído para estudo &amp; IA
                    </p>
                    {previewItem.fullText ? (
                      <pre className="mt-2 max-h-[360px] overflow-y-auto rounded-2xl border border-border bg-surface-elevated p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap text-ink">
                        {previewItem.fullText}
                      </pre>
                    ) : (
                      <p className="mt-2 text-sm text-ink-muted">
                        Nenhum texto extraído para este arquivo. Você pode baixá-lo normalmente ou criar uma anotação complementar.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
