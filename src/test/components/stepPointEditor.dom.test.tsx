// @vitest-environment jsdom
import { I18nProvider } from "@lingui/react";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import {
  StepPointActions,
  StepPointEditor,
} from "@/components/ladder/StepPointEditor";
import { i18n } from "@/lib/i18n";
import {
  parseStepPoints,
  readLadderDraftPoints,
  type StepPoints,
} from "@/lib/ladder/themeLayout";

vi.mock("@/components/Toast", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

const sample: StepPoints = {
  size: [1500, 2000],
  points: [[50, 60]],
  adultH: 0.13,
};

function setup(readOnly: boolean) {
  function Harness() {
    const [value, setValue] = useState(sample);
    return (
      <>
        <StepPointEditor
          kind="doc"
          image="/test.webp"
          value={value}
          readOnly={readOnly}
          onChange={setValue}
        />
        {!readOnly && (
          <StepPointActions kind="doc" value={value} onChange={setValue} />
        )}
      </>
    );
  }
  render(
    <I18nProvider i18n={i18n}>
      <Harness />
    </I18nProvider>,
  );
}

describe("StepPointEditor", () => {
  it("previews, moves and clears points in the draft", () => {
    setup(false);
    const paste = screen.getByRole("textbox", { name: "Dán toạ độ" });
    fireEvent.change(paste, {
      target: { value: 'ngang: {"size":[100,100],"points":[[1,2],[3,4]]}' },
    });
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Bậc 2" }),
    ).not.toBeInTheDocument();
    fireEvent.change(paste, { target: { value: "[[30,40],[65,90]]" } });
    const second = screen.getByRole("button", { name: "Bậc 2" });
    fireEvent.keyDown(second, { key: "ArrowRight" });
    expect(second.style.left).toBe(`${(67 / 1500) * 100}%`);
    fireEvent.click(screen.getByRole("button", { name: "Xoá hết chấm" }));
    expect(
      screen.queryByRole("button", { name: "Bậc 1" }),
    ).not.toBeInTheDocument();
  });

  it("shows existing points in read-only mode without edit controls", () => {
    setup(true);
    expect(screen.getByRole("button", { name: "Bậc 1" })).toBeDisabled();
    expect(
      screen.queryByRole("textbox", { name: "Dán toạ độ" }),
    ).not.toBeInTheDocument();
  });

  it("preserves one-point drafts without using them to position people", () => {
    expect(readLadderDraftPoints(sample)).toEqual(sample);
    expect(parseStepPoints(sample)).toBeUndefined();
    expect(readLadderDraftPoints({ ...sample, points: [null] })).toBeNull();
  });
});
