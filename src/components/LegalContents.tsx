import type { ReactNode } from "react";

export function legalSectionId(title: string) {
  return `legal-${title.toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}

export function LegalContents({ children }: { children: ReactNode }) {
  return <div className="legal-body">{children}</div>;
}
