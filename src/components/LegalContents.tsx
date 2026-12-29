import type { ReactNode } from "react";

export function legalSectionId(title: string) {
  return `legal-${title.toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}

export function LegalContents({ sections, children }: { sections: string[]; children: ReactNode }) {
  return (
    <div className="legal-layout">
      <details className="legal-mobile-toc">
        <summary>Trong trang này</summary>
        <ol>{sections.map((title, index) => <li key={title}><a href={`#${legalSectionId(title)}`}><span>{index + 1}.</span> {title}</a></li>)}</ol>
      </details>
      <aside className="legal-desktop-toc" aria-label="Trong trang này">
        <h2>Trong trang này</h2>
        <ol>{sections.map((title, index) => <li key={title}><a href={`#${legalSectionId(title)}`}><span>{index + 1}</span>{title}</a></li>)}</ol>
      </aside>
      <div className="legal-body">{children}</div>
    </div>
  );
}
