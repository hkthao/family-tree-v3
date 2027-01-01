// `:hover` chỉ áp cho máy có chuột: trên điện thoại, chạm vào là nền hover "dính" lại.
// Chặn một chỗ cho cả CSS viết tay, biến thể Tailwind tự viết và CSS thư viện.
const HOVER = /(?<!\\):hover(?![\w-])/;
// `:hover` nằm trong `:not(...)` thì không tính: `:not(:hover)` phải giữ nguyên trên cảm ứng.
const NEGATED = /:not\((?:[^()]|\([^()]*\))*\)/g;

export const guardHover = {
  postcssPlugin: "guard-hover",
  OnceExit(root, { AtRule }) {
    root.walkRules((rule) => {
      for (let p = rule.parent; p; p = p.parent) {
        if (p.type === "atrule" && (/hover:\s*hover/.test(p.params) || /keyframes$/.test(p.name))) return;
      }
      const hover = rule.selectors.filter((s) => HOVER.test(s.replace(NEGATED, "")));
      if (!hover.length) return;
      const rest = rule.selectors.filter((s) => !hover.includes(s));
      const media = new AtRule({ name: "media", params: "(hover: hover)" });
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
