import { describe, expect, it } from "vitest";

import { buildQuiz, type QuizData, type QuizPerson } from "@/lib/quiz/generate";
import { scoreFor, weekKey } from "@/lib/quiz/progress";

const person = (id: string, over: Partial<QuizPerson> = {}): QuizPerson => ({
  id, full_name: `Người ${id}`, gender: "M", birth_year: null, father_id: null, mother_id: null,
  generation: 1, is_living: false, is_root: false, gio_month: null, gio_day: null, ...over,
});

const data: QuizData = {
  persons: [
    person("a", { is_root: true, gio_day: 10, gio_month: 3 }),
    person("b", { father_id: "a", generation: 2, birth_order: 1, gio_day: 2, gio_month: 8 }),
    person("c", { father_id: "a", generation: 2, birth_order: 2 }),
    person("d", { father_id: "a", generation: 2, birth_order: 3, gender: "F" }),
    person("e", { father_id: "b", generation: 3, is_living: true }),
    person("f", { father_id: "c", generation: 3, is_living: true }),
  ],
  graves: [
    { person_id: "a", place: "Đồi Thông" },
    { person_id: "b", place: "Nghĩa trang Đông" },
    { person_id: "c", place: "Gò Cao" },
  ],
  book: { origin_place: "Nghệ An", ancestral_hall: null, chief_name: null, compiled_year: 1998 },
};

describe("buildQuiz", () => {
  const quiz = buildQuiz(data, "seed", "bac");

  it("cùng hạt giống ra cùng đề, không phụ thuộc thứ tự dữ liệu", () => {
    expect(buildQuiz({ ...data, persons: [...data.persons].reverse() }, "seed", "bac")).toEqual(quiz);
  });

  it("mỗi câu có đáp án đúng duy nhất và không lặp lựa chọn", () => {
    expect(quiz.length).toBeGreaterThanOrEqual(5);
    for (const q of quiz) {
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.options.length).toBeGreaterThanOrEqual(3);
      expect(q.options[q.answer]).toBeTruthy();
      for (const o of q.options) expect(o.charAt(0)).toBe(o.charAt(0).toLocaleUpperCase("vi"));
    }
  });

  it("không hỏi ngày giỗ, mộ phần của người còn sống; câu in lên ảnh không nhắc người sống", () => {
    for (let i = 0; i < 20; i++) {
      for (const q of buildQuiz(data, `s${i}`, "nam")) {
        if (q.domain === "gio" || q.domain === "grave") expect(["e", "f"]).not.toContain(q.personId);
        if (q.safe) expect(q.prompt).not.toMatch(/Người [ef]/);
      }
    }
  });

  it("ít dữ liệu thì chỉ bù bằng câu văn hoá, không bịa câu về dòng họ", () => {
    const empty = { persons: [person("x")], graves: [], book: { origin_place: null, ancestral_hall: null, chief_name: null, compiled_year: null } };
    expect(buildQuiz(empty, "s", "bac").every((q) => q.domain === "culture")).toBe(true);
  });
});

describe("phủ các mảng", () => {
  const rich: QuizData = {
    ...data,
    persons: data.persons.map((p, i) => (p.is_living ? { ...p, nickname: `Bí mật ${p.id}`, occupation: `Nghề kín ${p.id}`, branch_id: "c1" } : { ...p, courtesy_name: `Tự ${p.id}`, birth_year: 1900 + i, branch_id: ["b1", "b2", "c1", "b1"][i % 4] })),
    branches: [{ id: "b1", name: "Chi Một", head_person_id: "b", ancestral_house: "Xóm Trên" }, { id: "b2", name: "Chi Hai", head_person_id: "c", ancestral_house: "Xóm Dưới" }, { id: "c1", name: "Chi Ba", head_person_id: "d", ancestral_house: "Xóm Giữa" }],
    milestones: [{ id: "m1", title: "Dựng từ đường", year: 1930 }],
    events: [{ id: "e1", title: "Chạp họ", lunar_day: 12, lunar_month: 12 }, { id: "e2", title: "Tế Tổ", lunar_day: 10, lunar_month: 3 }, { id: "e3", title: "Họp họ", lunar_day: 2, lunar_month: 1 }],
  };

  it("mỗi mảng có dữ liệu đều ra được câu", () => {
    for (const d of ["names", "life", "branch", "history"] as const) {
      expect(buildQuiz(rich, "s", "bac", 3, d).length, d).toBeGreaterThan(0);
    }
  });

  it("không lộ tên gọi, nghề của người còn sống", () => {
    for (const d of ["names", "life"] as const) {
      expect(JSON.stringify(buildQuiz(rich, "s", "bac", 50, d))).not.toMatch(/Bí mật|Nghề kín/);
    }
  });
});

describe("điểm và tuần", () => {
  it("đúng được 100 cộng thưởng tốc độ, sai được 0", () => {
    expect(scoreFor(true, 20, 20)).toBe(150);
    expect(scoreFor(true, 0, 20)).toBe(100);
    expect(scoreFor(false, 20, 20)).toBe(0);
  });
  it("tuần ISO", () => {
    expect(weekKey(new Date(2026, 11, 20))).toBe("2026-W51");
  });
});
