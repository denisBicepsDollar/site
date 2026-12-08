import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";

export interface LegalSection {
  id: string;
  title: string;
  /** Абзацы и списки раздела — обычные React-узлы. */
  content: ReactNode;
}

interface LegalDocumentProps {
  title: string;
  updatedAt?: string;
  intro: ReactNode;
  sections: LegalSection[];
  numberSectionHeadings?: boolean;
}

function Paragraph({ children }: { children: ReactNode }) {
  return (
    <p className="text-[15px] leading-relaxed text-muted-foreground">
      {children}
    </p>
  );
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item, index) => (
        <li
          key={index}
          className="relative pl-5 text-[15px] leading-relaxed text-muted-foreground before:absolute before:left-0 before:top-[0.65em] before:size-1.5 before:rounded-full before:bg-clay"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}

/**
 * Общая вёрстка юридических страниц (политика конфиденциальности,
 * пользовательское соглашение): заголовок, дата обновления,
 * оглавление и разделы.
 */
export function LegalDocument({
  title,
  updatedAt,
  intro,
  sections,
  numberSectionHeadings = false,
}: LegalDocumentProps) {
  return (
    <main className="w-full py-6 md:py-10">
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-4">
          <Link
            href="/"
            className="inline-flex w-fit items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-forest"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            На главную
          </Link>

          <div className="flex flex-col gap-3">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-forest/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-forest">
              <ShieldCheck aria-hidden="true" className="size-3.5" />
              Документы
            </span>
            <h1 className="max-w-4xl hyphens-auto [overflow-wrap:anywhere] text-3xl font-semibold tracking-tighter sm:text-5xl lg:text-6xl">
              {title}
            </h1>
            {updatedAt && (
              <p className="text-sm text-muted-foreground">
                Обновлено: {updatedAt}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
          <Card variant="header">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText aria-hidden="true" className="size-4 text-clay" />
                Текст документа
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-8">
              {intro && <div className="flex flex-col gap-3">{intro}</div>}

              {sections.map((section, index) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-28 flex min-w-0 flex-col gap-3 [overflow-wrap:anywhere]"
                >
                  <h2 className="text-xl font-semibold tracking-tight text-forest sm:text-2xl">
                    {numberSectionHeadings ? `${index + 1}. ` : ""}{section.title}
                  </h2>
                  {section.content}
                </section>
              ))}
            </CardContent>
          </Card>

          <aside className="lg:sticky lg:top-28">
            <Card density="compact">
              <CardHeader>
                <CardTitle className="text-sm font-semibold">
                  Содержание
                </CardTitle>
              </CardHeader>
              <CardContent>
                <nav aria-label="Содержание документа">
                  <ol className="flex flex-col gap-2 text-sm text-muted-foreground">
                    {sections.map((section, index) => (
                      <li key={section.id}>
                        <a
                          href={`#${section.id}`}
                          className="flex gap-2 transition-colors hover:text-forest"
                        >
                          <span className="tabular-nums text-clay">
                            {index + 1}.
                          </span>
                          <span>{section.title}</span>
                        </a>
                      </li>
                    ))}
                  </ol>
                </nav>
              </CardContent>
            </Card>
          </aside>
        </div>
      </div>
    </main>
  );
}

export { Paragraph as LegalParagraph, List as LegalList };
