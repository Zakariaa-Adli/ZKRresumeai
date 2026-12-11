import type { ResumeWithSections } from "@/types";
import {
  normalizeResume,
  splitLines,
  splitSectionsForSidebar,
  stripBullet,
  type ResumeBlock,
  type ResumeSectionModel,
} from "@/lib/resume-model";
import { getTemplateTheme, type TemplateTheme } from "@/lib/template-theme";

function EntryList({ section, tone }: { section: ResumeSectionModel; tone: "light" | "dark" }) {
  const entries = section.blocks.flatMap((block) => (block.kind === "entries" ? block.entries : []));
  const muted = tone === "dark" ? "text-white/70" : "text-slate-500";
  return (
    <div className="space-y-3">
      {entries.map((entry, index) => (
        <div key={index}>
          <div className="flex items-baseline justify-between gap-2" dir="auto">
            <p className={`text-sm font-semibold ${tone === "dark" ? "text-white" : "text-slate-800"}`}>
              {entry.title}
              {entry.subtitle ? <span className={`font-normal ${muted}`}> — {entry.subtitle}</span> : null}
            </p>
            {entry.period ? <span className={`text-xs shrink-0 ${muted}`}>{entry.period}</span> : null}
          </div>
          {entry.description
            ? splitLines(entry.description).map((line, lineIndex) => {
                const { text, bullet } = stripBullet(line);
                return (
                  <p
                    key={lineIndex}
                    dir="auto"
                    className={`text-sm mt-0.5 leading-relaxed ${tone === "dark" ? "text-white/80" : "text-slate-600"} ${bullet ? "pl-3 -indent-3" : ""}`}
                  >
                    {bullet ? "• " : ""}
                    {text}
                  </p>
                );
              })
            : null}
        </div>
      ))}
    </div>
  );
}

function BlockList({ blocks, tone }: { blocks: ResumeBlock[]; tone: "light" | "dark" }) {
  const muted = tone === "dark" ? "text-white/85" : "text-slate-700";
  const chips = tone === "dark" ? "border-white/40 text-white/90" : "border-slate-300 text-slate-600";

  return (
    <div className="space-y-2">
      {blocks.map((block, index) => {
        if (block.kind === "text") {
          return (
            <p key={index} dir="auto" className={`text-sm leading-relaxed ${muted}`}>
              {splitLines(block.text).map((line, lineIndex) => (
                <span key={lineIndex} className="block">
                  {line}
                </span>
              ))}
            </p>
          );
        }

        if (block.kind === "list") {
          return (
            <div key={index} className="flex flex-wrap gap-1.5">
              {block.items.map((item, itemIndex) => (
                <span key={itemIndex} dir="auto" className={`text-xs rounded-full border px-2.5 py-1 ${chips}`}>
                  {item}
                </span>
              ))}
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}

function SectionBody({ section, tone }: { section: ResumeSectionModel; tone: "light" | "dark" }) {
  const hasEntries = section.blocks.some((block) => block.kind === "entries");
  const otherBlocks = section.blocks.filter((block) => block.kind !== "entries");
  return (
    <>
      {hasEntries ? <EntryList section={section} tone={tone} /> : null}
      {otherBlocks.length > 0 ? <BlockList blocks={otherBlocks} tone={tone} /> : null}
    </>
  );
}

function SectionHeadings({
  sections,
  tone,
  headingClass,
}: {
  sections: ResumeSectionModel[];
  tone: "light" | "dark";
  headingClass: string;
}) {
  return (
    <>
      {sections.map((section) => (
        <div key={section.id} className="space-y-2">
          <h2 className={headingClass}>{section.title}</h2>
          <SectionBody section={section} tone={tone} />
        </div>
      ))}
    </>
  );
}

function Heading({ theme, title }: { theme: TemplateTheme; title: string }) {
  const className = [
    "text-xs font-bold",
    theme.uppercaseHeadings ? "uppercase tracking-wide" : "",
    theme.headingAlign === "center" ? "text-center" : "",
    theme.accentHeadings ? "" : "text-slate-500",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={theme.headingAlign === "center" ? "text-center" : ""}>
      <h2 dir="auto" className={className} style={theme.accentHeadings ? { color: theme.accent } : undefined}>
        {title}
      </h2>
      {theme.headingRule !== "none" && sectionRule(theme)}
    </div>
  );
}

function sectionRule(theme: TemplateTheme) {
  return (
    <div
      className={`mt-1 h-px ${theme.headingRule === "short" ? "w-12" : "w-full"} ${theme.headingAlign === "center" ? "mx-auto" : ""}`}
      style={{ backgroundColor: theme.headingRule === "accent" ? theme.accent : "#cbd5e1" }}
    />
  );
}

function Sections({ sections, theme }: { sections: ResumeSectionModel[]; theme: TemplateTheme }) {
  return (
    <div className="space-y-5">
      {sections.map((section) => (
        <div key={section.id} className="space-y-2">
          <Heading theme={theme} title={section.title} />
          <SectionBody section={section} tone="light" />
        </div>
      ))}
    </div>
  );
}

function ContactLine({ contact, className }: { contact: string[]; className: string }) {
  if (contact.length === 0) return null;
  return (
    <div className={`flex flex-wrap gap-x-3 gap-y-1 text-sm ${className}`}>
      {contact.map((item, index) => (
        <span key={index} dir="auto">{item}</span>
      ))}
    </div>
  );
}

export function ResumePreview({ resume }: { resume: ResumeWithSections }) {
  const document = normalizeResume(resume);
  const theme = getTemplateTheme(resume.templateId);
  const { sidebar, main } = splitSectionsForSidebar(document);
  const name = document.name;
  const headline = document.headline;

  // Match the exported documents: serif templates stay serif on screen.
  const fontFamily =
    theme.font === "serif"
      ? 'Georgia, "Times New Roman", Times, serif'
      : 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
  const nameSpacing =
    theme.letterSpacing > 0 ? `${(theme.letterSpacing / theme.nameSize).toFixed(3)}em` : undefined;

  if (theme.layout === "sidebar") {
    return (
      <div
        data-template={theme.id}
        data-layout={theme.layout}
        className="bg-white text-slate-900 rounded-lg border shadow-sm max-w-[720px] mx-auto overflow-hidden"
        style={{ fontFamily }}
      >
        <div className="flex min-h-[560px]">
          <aside className="w-[34%] p-6 text-white space-y-4" style={{ backgroundColor: theme.sidebarBg }}>
            <div>
              <h1 dir="auto" className="text-xl font-bold leading-tight" style={{ letterSpacing: nameSpacing }}>{name}</h1>
              {headline ? <p dir="auto" className="text-xs mt-1 text-white/80">{headline}</p> : null}
            </div>
            <div className="space-y-1 text-xs text-white/85">
              {document.contact.map((item, index) => (
                <p key={index} dir="auto">{item}</p>
              ))}
            </div>
            <SectionHeadings
              sections={sidebar}
              tone="dark"
              headingClass="text-[10px] font-bold uppercase tracking-widest text-white/90 border-b border-white/30 pb-1"
            />
          </aside>
          <div className="flex-1 p-7 space-y-5">
            {main.length === 0 ? (
              <p className="text-sm text-slate-400 italic">Add sections in the editor to see them here.</p>
            ) : (
              <Sections sections={main} theme={theme} />
            )}
          </div>
        </div>
      </div>
    );
  }

  if (theme.layout === "band") {
    return (
      <div
        data-template={theme.id}
        data-layout={theme.layout}
        className="bg-white text-slate-900 rounded-lg border shadow-sm max-w-[720px] mx-auto overflow-hidden"
        style={{ fontFamily }}
      >
        <header className="px-8 py-7 text-white" style={{ backgroundColor: theme.accent }}>
          <h1 dir="auto" className="text-2xl font-bold leading-tight" style={{ letterSpacing: nameSpacing }}>{name}</h1>
          {headline ? <p dir="auto" className="text-sm mt-1 text-white/90">{headline}</p> : null}
          <ContactLine contact={document.contact} className="mt-3 text-white/85 text-xs" />
        </header>
        <div className="p-8 pt-6">
          {document.sections.length === 0 ? (
            <p className="text-sm text-slate-400 italic">Add sections in the editor to see them here.</p>
          ) : (
            <Sections sections={document.sections} theme={theme} />
          )}
        </div>
      </div>
    );
  }

  if (theme.layout === "centered") {
    return (
      <div
        data-template={theme.id}
        data-layout={theme.layout}
        className="bg-white text-slate-900 rounded-lg border shadow-sm max-w-[720px] mx-auto p-10"
        style={{ fontFamily }}
      >
        <header className="text-center pb-4">
          <h1 dir="auto" className="text-2xl font-bold uppercase" style={{ letterSpacing: nameSpacing ?? "0.08em" }}>{name}</h1>
          {headline ? <p dir="auto" className="text-sm text-slate-500 mt-1">{headline}</p> : null}
          <ContactLine contact={document.contact} className="mt-2 justify-center text-slate-500 text-xs" />
          <div className="mt-4 h-px w-24 mx-auto" style={{ backgroundColor: theme.accent }} />
        </header>
        <div className="space-y-5 pt-2">
          {document.sections.length === 0 ? (
            <p className="text-sm text-slate-400 italic text-center">Add sections in the editor to see them here.</p>
          ) : (
            <Sections sections={document.sections} theme={theme} />
          )}
        </div>
      </div>
    );
  }

  // classic / dense / minimal
  return (
    <div
      data-template={theme.id}
      data-layout={theme.layout}
      className={`bg-white text-slate-900 rounded-lg border shadow-sm max-w-[720px] mx-auto ${theme.layout === "minimal" ? "p-12" : "p-8"}`}
      style={{ fontFamily }}
    >
      <header className={theme.layout === "minimal" ? "pb-8" : "pb-4 border-b border-slate-200"}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 dir="auto" className={`font-bold leading-tight ${theme.layout === "dense" ? "text-xl" : "text-2xl"}`} style={{ letterSpacing: nameSpacing }}>{name}</h1>
            {headline ? (
              <p dir="auto" className={`text-sm mt-0.5 ${theme.layout === "dense" ? "font-medium" : "text-slate-500"}`} style={theme.layout === "dense" ? { color: theme.accent } : undefined}>
                {headline}
              </p>
            ) : null}
          </div>
          {document.contact.length > 0 ? (
            <div className={`text-xs ${theme.layout === "minimal" ? "text-slate-500" : "text-slate-500"} text-right space-y-0.5`}>
              {document.contact.map((item, index) => (
                <p key={index} dir="auto">{item}</p>
              ))}
            </div>
          ) : null}
        </div>
      </header>
      <div className={`space-y-5 ${theme.layout === "minimal" ? "pt-4" : "pt-5"}`}>
        {document.sections.length === 0 ? (
          <p className="text-sm text-slate-400 italic">Add sections in the editor to see them here.</p>
        ) : (
          <Sections sections={document.sections} theme={theme} />
        )}
      </div>
    </div>
  );
}
