// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { ClanDescription } from "@/components/ClanDescription";

describe("ClanDescription", () => {
  it("nối dòng họ liên kết vào sau lời giới thiệu, tên họ là liên kết", () => {
    const { container } = render(
      <MemoryRouter>
        <ClanDescription text="Họ gốc ở làng." links={[{ key: "a", id: "c1", label: "Thông gia", name: "Họ Mẫu" }]} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: "Họ Mẫu" }).getAttribute("href")).toBe("/clans/c1");
    expect(container.textContent).toContain("Họ gốc ở làng. Thông gia: Họ Mẫu");
  });
});
