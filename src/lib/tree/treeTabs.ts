import type { TreeMode } from "@/components/tree/TreeOptionsPanel";

export type TreeTab = TreeMode | "lineage" | "ladder";

export function readTreeTab(params: URLSearchParams, isMember: boolean): TreeTab {
  const mode = params.get("mode");
  if (mode === "3d" || mode === "folder" || mode === "fan") return mode;
  if (isMember && mode === "ladder") return mode;
  return isMember && params.get("view") === "lineage" ? "lineage" : "2d";
}

export function writeTreeTab(params: URLSearchParams, tab: TreeTab): URLSearchParams {
  const next = new URLSearchParams(params);
  next.delete("view");
  next.delete("mode");
  if (tab === "lineage") next.set("view", "lineage");
  else if (tab !== "2d") next.set("mode", tab);
  return next;
}
