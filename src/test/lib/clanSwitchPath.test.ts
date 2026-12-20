import { describe, expect, it } from "vitest";

import { clanSwitchPath } from "@/lib/clanSwitchPath";

const viewer = { id: "second", role: "viewer" } as const;

describe("clanSwitchPath", () => {
  it("preserves the calendar and its safe tab while dropping clan-specific parameters", () => {
    expect(clanSwitchPath({
      pathname: "/clans/first/events/",
      search: "?muc=am-duong&panel=event-edit&id=123",
    }, "first", viewer)).toBe("/clans/second/events?muc=am-duong");
  });

  it.each([
    "",
    "/people/person-id",
    "/people/new",
    "/timeline/p/person-id",
    "/board/post-id",
    "/fund",
    "/unknown",
  ])("returns to the overview from %s", (suffix) => {
    expect(clanSwitchPath({
      pathname: `/clans/first${suffix}`,
      search: "?panel=edit-person",
    }, "first", viewer)).toBe("/clans/second");
  });

  it("preserves the clan-wide timeline", () => {
    expect(clanSwitchPath({
      pathname: "/clans/first/timeline/clan",
      search: "",
    }, "first", viewer)).toBe("/clans/second/timeline/clan");
  });

  it("keeps settings only when the destination role allows it", () => {
    const location = { pathname: "/clans/first/settings", search: "" };
    expect(clanSwitchPath(location, "first", viewer)).toBe("/clans/second");
    expect(clanSwitchPath(location, "first", { ...viewer, role: "admin" }))
      .toBe("/clans/second/settings");
  });
});
