/** Tìm trên danh sách đã tải: không phân biệt hoa thường và dấu tiếng Việt. */
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();

export const matchText = (text: string, q: string) =>
  fold(text).includes(fold(q.trim()));
