import type { GreetingAudience, GreetingTone } from "@/lib/occasions/greetings";
import type { CardFormat } from "@/lib/cards/types";

/** Thiết kế của một thiệp chúc gửi một người — lưu ở card_shares.design để mở lại và sửa. */
export interface GreetingDesign {
  v: 1;
  fromId: string;
  toId: string;
  tone: GreetingTone;
  manualAudience: GreetingAudience | "";
  pick: number;
  /** Lời chúc đã sửa tay, theo lời gợi ý gốc. */
  edits: Record<string, string>;
  signature: string | null;
  templateId: string;
  format: CardFormat;
}

export const EMPTY_GREETING_DESIGN: GreetingDesign = {
  v: 1,
  fromId: "",
  toId: "",
  tone: "warm",
  manualAudience: "",
  pick: 0,
  edits: {},
  signature: null,
  templateId: "",
  format: "vertical",
};

/** Đọc thiết kế từ JSON lưu trong DB; thiệp cũ (chưa có thiết kế) hoặc JSON hỏng → dùng mặc định + các trường biết được. */
export function parseGreetingDesign(raw: unknown, fallback: Partial<GreetingDesign> = {}): GreetingDesign {
  const base = { ...EMPTY_GREETING_DESIGN, ...fallback };
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown, d: string) => (typeof v === "string" ? v : d);
  const tone = r.tone === "formal" || r.tone === "warm" || r.tone === "funny" ? r.tone : base.tone;
  const format = r.format === "square" || r.format === "vertical" ? r.format : base.format;
  const edits: Record<string, string> = {};
  if (r.edits && typeof r.edits === "object") {
    for (const [k, v] of Object.entries(r.edits as Record<string, unknown>)) if (typeof v === "string") edits[k] = v;
  }
  return {
    v: 1,
    fromId: str(r.fromId, base.fromId),
    toId: str(r.toId, base.toId),
    tone,
    manualAudience: typeof r.manualAudience === "string" ? (r.manualAudience as GreetingAudience | "") : base.manualAudience,
    pick: typeof r.pick === "number" && r.pick >= 0 ? Math.floor(r.pick) : base.pick,
    edits,
    signature: typeof r.signature === "string" ? r.signature : null,
    templateId: str(r.templateId, base.templateId),
    format,
  };
}
