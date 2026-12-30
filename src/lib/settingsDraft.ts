import type { UpdateClanInput } from "@/lib/queries/clan-update";

export function mergeSettingsPatches(...patches: Partial<UpdateClanInput>[]): Partial<UpdateClanInput> {
  return Object.assign({}, ...patches);
}

export function sharingNeedsConsent(saved: Pick<UpdateClanInput, "visibility" | "public_show_tree" | "share_show_living" | "share_sections">, draft: Pick<UpdateClanInput, "visibility" | "public_show_tree" | "share_show_living" | "share_sections">) {
  return (
    (saved.visibility === "private" && draft.visibility === "public") ||
    (!saved.public_show_tree && !!draft.public_show_tree) ||
    (!saved.share_show_living && !!draft.share_show_living) ||
    (draft.share_sections ?? []).some((section) => !(saved.share_sections ?? []).includes(section))
  );
}
