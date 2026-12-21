#!/usr/bin/env node
/**
 * Mỗi mục có trang mục lục `<mục>.html` và thư mục `<mục>/` chứa bài. Máy chủ chuyển `/<mục>` sang `/<mục>/`, thư mục không có
 * index.html thì trả 403. Chép trang mục lục vào đó. Chạy SAU pagefind để tìm kiếm không lập chỉ mục trang trùng.
 */
import { copyFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
for (const hub of ["so-tay", "blog", "le-hoi", "huong-dan", "phan-mem", "di-san"]) {
  if (existsSync(join(dist, `${hub}.html`)) && existsSync(join(dist, hub))) {
    copyFileSync(join(dist, `${hub}.html`), join(dist, hub, "index.html"));
  }
}
console.log("[hub-index] ok");
