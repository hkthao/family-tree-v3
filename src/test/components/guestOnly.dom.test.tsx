/// <reference types="@testing-library/jest-dom" />
/**
 * @vitest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { GuestOnly } from "@/components/GuestOnly";

const auth = vi.hoisted(() => ({ user: null as null | { id: string }, loading: false }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));

const show = (url: string) => render(
  <MemoryRouter initialEntries={[url]}>
    <Routes>
      <Route path="/login" element={<GuestOnly>form đăng nhập</GuestOnly>} />
      <Route path="/" element={<>trang chủ</>} />
      <Route path="/clans" element={<>dòng họ</>} />
    </Routes>
  </MemoryRouter>,
);

describe("GuestOnly", () => {
  it("khách thấy form", () => {
    auth.user = null;
    show("/login");
    expect(screen.getByText("form đăng nhập")).toBeInTheDocument();
  });

  it("còn phiên thì vào trang chủ, hoặc đúng trang ?next=", () => {
    auth.user = { id: "u" };
    const home = show("/login");
    expect(screen.getByText("trang chủ")).toBeInTheDocument();
    home.unmount();
    show("/login?next=%2Fclans");
    expect(screen.getByText("dòng họ")).toBeInTheDocument();
  });
});
