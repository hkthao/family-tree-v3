import type { ClanSummary } from "@/lib/queries/clans";

// Only exact routes that the destination membership is enough to open.
const memberPages = new Set([
  "tree", "people", "relations", "events", "thiep", "map", "timeline/clan",
  "du-lieu", "dong-gop", "menu",
]);
const adminPages = new Set(["members", "settings", "chia-se", "ket-noi-ai"]);

export function clanSwitchPath(
  location: { pathname: string; search: string },
  currentClanId: string,
  destination: Pick<ClanSummary, "id" | "role">,
  isPlatformAdmin = false,
): string {
  const home = `/clans/${destination.id}`;
  const prefix = `/clans/${currentClanId}/`;
  if (!location.pathname.startsWith(prefix)) return home;

  const page = location.pathname.slice(prefix.length).replace(/\/+$/, "");
  const isAdmin = isPlatformAdmin || destination.role === "admin";
  const isMember = isAdmin || destination.role !== null;
  if (!(isMember && memberPages.has(page)) && !(isAdmin && adminPages.has(page))) {
    return home;
  }

  // Keep only view options known to work without records from the old clan.
  const search = new URLSearchParams(location.search);
  const calendarTab = search.get("muc");
  if (page === "events" && (calendarTab === "am-duong" || calendarTab === "su-kien")) {
    return `${home}/events?muc=${calendarTab}`;
  }
  return `${home}/${page}`;
}
