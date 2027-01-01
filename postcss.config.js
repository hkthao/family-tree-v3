// `:hover` chỉ TẮT trên điện thoại (chạm vào là nền hover "dính" lại); máy tính luôn có.
// Chặn một chỗ cho cả CSS viết tay, biến thể Tailwind tự viết và CSS thư viện.
const HOVER = /(?<!\\):hover(?![\w-])/;
// `:hover` nằm trong `:not(...)` thì không tính: `:not(:hover)` phải giữ nguyên trên cảm ứng.
const NEGATED = /:not\((?:[^()]|\([^()]*\))*\)/g;
// Bật khi có chuột, HOẶC màn rộng cỡ máy tính: có máy tính bị trình duyệt nhận là cảm ứng.
export const HOVER_MEDIA = "(hover: hover), (any-hover: hover), (min-width: 1024px)";
const HOVER_ONLY = /^\(hover:\s*hover\)(\s*and\s*\(pointer:\s*fine\))?$/;

export const guardHover = {
  postcssPlugin: "guard-hover",
  OnceExit(root, { AtRule }) {
    // Chốt `@media (hover: hover)` viết tay cũng theo cùng một điều kiện.
    root.walkAtRules("media", (at) => {
      if (HOVER_ONLY.test(at.params.trim())) at.params = HOVER_MEDIA;
    });
    root.walkRules((rule) => {
      for (let p = rule.parent; p; p = p.parent) {
        if (p.type === "atrule" && (/hover:\s*hover/.test(p.params) || /keyframes$/.test(p.name))) return;
      }
      const hover = rule.selectors.filter((s) => HOVER.test(s.replace(NEGATED, "")));
      if (!hover.length) return;
      const rest = rule.selectors.filter((s) => !hover.includes(s));
      const media = new AtRule({ name: "media", params: HOVER_MEDIA });
      media.append(rule.clone({ selectors: hover }));
      rule.after(media);
      if (rest.length) rule.selectors = rest;
      else rule.remove();
    });
  },
};

export default {
  plugins: [(await import("tailwindcss")).default, guardHover, (await import("autoprefixer")).default],
};
