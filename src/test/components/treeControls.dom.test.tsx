// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TreeControls } from "@/components/tree/TreeControls";
import { setMiniMapOpen, useMiniMapOpen } from "@/components/tree/miniMapOpen";
import { TreeLoading } from "@/components/tree/TreeStage";

describe("tree frame controls", () => {
  it("starts with the minimap closed and toggles it from the control strip", () => {
    function MapState() {
      return useMiniMapOpen() ? <span>Map is open</span> : null;
    }
    render(
      <>
        <TreeControls miniMap fullscreen={false} onToggleFullscreen={vi.fn()} onZoomIn={vi.fn()} onZoomOut={vi.fn()} />
        <MapState />
      </>,
    );
    try {
      expect(screen.queryByText("Map is open")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Hiện bản đồ" }));
      expect(screen.getByText("Map is open")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Ẩn bản đồ" }));
      expect(screen.queryByText("Map is open")).toBeNull();
    } finally {
      setMiniMapOpen(false);
      localStorage.removeItem("tree.minimap");
    }
  });

  it("keeps the existing control identifiers and handlers", () => {
    const fullscreen = vi.fn();
    const zoomIn = vi.fn();
    const zoomOut = vi.fn();
    render(
      <TreeControls
        fullscreen={false}
        onToggleFullscreen={fullscreen}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        testIds={{ fullscreen: "tree-fullscreen", zoomIn: "tree-zoom-in", zoomOut: "tree-zoom-out" }}
      />,
    );
    fireEvent.click(screen.getByTestId("tree-fullscreen"));
    fireEvent.click(screen.getByTestId("tree-zoom-in"));
    fireEvent.click(screen.getByTestId("tree-zoom-out"));
    expect(fullscreen).toHaveBeenCalledOnce();
    expect(zoomIn).toHaveBeenCalledOnce();
    expect(zoomOut).toHaveBeenCalledOnce();
  });

  it("announces the skeleton as busy without exposing decorative cards", () => {
    render(<TreeLoading />);
    expect(screen.getByRole("status").getAttribute("aria-busy")).toBe("true");
    expect(screen.getByText("Đang tải cây…")).toBeTruthy();
  });
});
