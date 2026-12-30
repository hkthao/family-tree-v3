/** Nền của màn đang chơi đố vui — người chơi tự chọn, nhớ trên máy. Màu nằm ở quiz.css (`.qz[data-theme]`). */
export const QUIZ_THEMES = ["dem", "tim", "ngoc"] as const;
export type QuizTheme = (typeof QUIZ_THEMES)[number];

const KEY = "quiz:theme";

export function readQuizTheme(): QuizTheme {
  const stored = localStorage.getItem(KEY);
  return QUIZ_THEMES.find((x) => x === stored) ?? "dem";
}

export function saveQuizTheme(theme: QuizTheme): void {
  localStorage.setItem(KEY, theme);
}
