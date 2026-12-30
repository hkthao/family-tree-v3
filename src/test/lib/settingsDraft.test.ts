import { describe, expect, it } from "vitest";
import { mergeSettingsPatches, sharingNeedsConsent } from "@/lib/settingsDraft";

describe("settings draft patches", () => {
  it("merges only provided changed sections without injecting sharing fields", () => {
    expect(mergeSettingsPatches({ disabled_features: ["quiz"] }, { theme_mode: "off", theme_id: null })).toEqual({ disabled_features: ["quiz"], theme_mode: "off", theme_id: null });
  });
  it("blocks widening public access until consent", () => {
    const saved = { visibility: "private" as const, public_show_tree: false, share_show_living: false, share_sections: [] };
    expect(sharingNeedsConsent(saved, { ...saved, visibility: "public" })).toBe(true);
    expect(sharingNeedsConsent(saved, { ...saved, share_sections: [] })).toBe(false);
  });
});
