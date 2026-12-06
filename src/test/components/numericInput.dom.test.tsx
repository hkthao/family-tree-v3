/**
 * @vitest-environment jsdom
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { NumericInput, parseBounded } from "@/components/ui/numeric-input";

function Harness({ min, max, initial = "" }: { min: number; max: number; initial?: string }) {
  const [v, setV] = useState(initial);
  return <NumericInput aria-label="o" value={v} onChange={setV} min={min} max={max} />;
}
const box = () => screen.getByLabelText("o") as HTMLInputElement;
const type = (s: string) => fireEvent.change(box(), { target: { value: s } });

describe("NumericInput", () => {
  it("chỉ nhận chữ số; chữ lẫn số thì chỉ giữ số", () => {
    render(<Harness min={1} max={12} />);
    type("a");
    expect(box().value).toBe("");
    type("1a2");
    expect(box().value).toBe("12");
  });

  it("gõ vượt max thì không nhận (tháng 45 → giữ 4)", () => {
    render(<Harness min={1} max={12} />);
    type("4");
    type("45");
    expect(box().value).toBe("4");
    type("13");
    expect(box().value).toBe("4");
    type("12");
    expect(box().value).toBe("12");
  });

  it("giới hạn số chữ số theo max (năm không quá 4 chữ số)", () => {
    render(<Harness min={1900} max={9999} />);
    type("19999");
    expect(box().value).toBe("1999");
  });

  it("rời ô mà nhỏ hơn min thì xoá; bằng/hơn min thì giữ", () => {
    render(<Harness min={1} max={31} initial="0" />);
    fireEvent.blur(box());
    expect(box().value).toBe("");
    type("5");
    fireEvent.blur(box());
    expect(box().value).toBe("5");
  });

  it("năm 1900–9999: 1800 bị xoá khi rời ô, 1950 giữ", () => {
    render(<Harness min={1900} max={9999} />);
    type("1800");
    fireEvent.blur(box());
    expect(box().value).toBe("");
    type("1950");
    fireEvent.blur(box());
    expect(box().value).toBe("1950");
  });

  it("có bàn phím số và nói giới hạn ra bằng title/data-*", () => {
    render(<Harness min={1} max={30} />);
    expect(box().inputMode).toBe("numeric");
    expect(box().type).toBe("text"); // không dùng type=number (cho gõ e, +, - và hiện mũi tên)
    expect(box().title).toBe("1–30");
    expect(box().dataset.min).toBe("1");
    expect(box().dataset.max).toBe("30");
  });
});

describe("parseBounded", () => {
  it("trả số nguyên trong khoảng, ngoài khoảng hoặc rỗng thì null", () => {
    expect(parseBounded("15", 1, 30)).toBe(15);
    expect(parseBounded("31", 1, 30)).toBeNull();
    expect(parseBounded("0", 1, 30)).toBeNull();
    expect(parseBounded("", 1, 30)).toBeNull();
    expect(parseBounded("1.5", 1, 30)).toBeNull();
  });
});
