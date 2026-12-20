import * as Sentry from "@sentry/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";

import App from "./App";
import { activateLocale, detectLocale } from "./lib/i18n";
import { I18nRoot } from "./lib/i18n/I18nRoot";
import { initAnalytics } from "./lib/analytics";
import { isReloadingForUpdate, reloadOnStaleChunk } from "./lib/chunkReload";
import { initPwa } from "./lib/pwa";
import { hasSignedUrls, persister, queryClient } from "./lib/queryClient";
import { isStaticCustomsQuery } from "./lib/queries/customs";
import { initSentry } from "./lib/sentry";
import { initThemes } from "./lib/themes/runtime";
import { initTheme } from "./lib/theme";
import "./index.css";

import { t } from "@lingui/core/macro";
// Sentry first — captures any error in subsequent boot steps too.
initSentry();
reloadOnStaleChunk();
initTheme();
initThemes();
initPwa();
initAnalytics();

// iOS Safari: block pinch-zoom + double-tap-zoom. The viewport meta
// `user-scalable=no` is ignored on iOS 10+; the only reliable knob
// is preventing the proprietary gesturestart/gesturechange events.
// Tree page's family-chart container opts back in via touch-action:none.
if (typeof window !== "undefined") {
  const block = (e: Event) => e.preventDefault();
  window.addEventListener("gesturestart", block);
  window.addEventListener("gesturechange", block);
  window.addEventListener("gestureend", block);
}

function render() {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Sentry.ErrorBoundary
        // Đang tự tải lại để lấy bản mới thì không nháy màn báo lỗi.
        fallback={() => (isReloadingForUpdate() ? <></> : (
          <div
            role="alert"
            style={{
              minHeight: "100dvh",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "24px",
              fontFamily: "Be Vietnam Pro, system-ui, sans-serif",
              background: "#FBF7F0",
              color: "#2A2320",
              textAlign: "center",
            }}
          >
            <div style={{ maxWidth: 420 }}>
              <h1
                style={{
                  fontFamily: "Noto Serif, Georgia, serif",
                  color: "#7A2E2E",
                }}
              >
                {t`Có lỗi xảy ra`}
              </h1>
              <p style={{ color: "#7A6F66" }}>
                {t`Tải lại trang để tiếp tục. Nếu lỗi lặp lại, báo cho quản trị.`}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{
                  marginTop: 16,
                  padding: "10px 24px",
                  background: "#7A2E2E",
                  color: "#FBF7F0",
                  border: 0,
                  borderRadius: 6,
                  cursor: "pointer",
                }}
              >
                {t`Tải lại trang`}
              </button>
            </div>
          </div>
        ))}
      >
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister,
            // 24h — past this, the persisted blob is dropped on hydrate.
            maxAge: 1000 * 60 * 60 * 24,
            // Bump when query key shapes change to invalidate old caches.
            // v2: clan-detail now includes data_version (cache freshness);
            //     dashboard + clan-stats added.
            // v3: tree-data query path now branches on member vs non-member
            //     (persons_public_safe view). Pre-fix browsers cached the
            //     blocked-by-RLS empty result for public-clan visitors; this
            //     bust forces a clean refetch through the new code path.
            // v4: clan_posts query shape thay đổi từ ClanPost[] sang
            //     {rows, total} cho pagination; persisted cache cũ dạng
            //     array khiến postsQ.data.total undefined → "no posts".
            // v5: announcements list cũ cached empty (trước khi seed prod);
            //     bell count refresh từ RPC nhưng list query dính cache
            //     → "Chưa có thông báo" dù badge hiện 1.
            // v6: URL ký ảnh đổi TTL 1h → 7 ngày + staleTime 6 ngày. Cache cũ
            //     giữ URL ký 1h (đã hết hạn) nhưng staleTime dài chặn refetch
            //     → ảnh lỗi InvalidJWT. Bust để bỏ URL cũ, ký lại 7 ngày.
            // v7: Sổ tay v2 đổi shape custom_entries (origin → origins[], thêm
            //     related_ids). Bản ghi cache cũ thiếu field mới → đọc
            //     origins.length trên undefined gây crash. Bust để bỏ shape cũ.
            // v8: cây thư mục thêm field `spouses` cho mỗi người. Cache cũ
            //     không có field đó → đọc spouses.map trên undefined làm
            //     trắng cả trang cây. Đúng vết xe của v4 và v7: thêm field
            //     vào một shape ĐANG nằm trong cache của người dùng thì
            //     phải bust, chứ deploy xong mới biết là người dùng chịu.
            // v9: Podcast lên sóng lúc chưa đồng bộ tập nào, nên trình duyệt
            //     của người đã mở trang lưu lại DANH SÁCH RỖNG. Đồng bộ xong
            //     vẫn thấy "Chưa có tập nào" — đúng vết xe của v5 (danh sách
            //     thông báo cached rỗng trước khi seed prod).
            // v10: đóng góp cộng đồng (person_memories) thêm applied / identify /
            //     question_id… Cache cũ thiếu `applied` → đọc applied.length trên
            //     undefined làm hỏng dòng ở trang Đóng góp nội dung (MemoryRow).
            // v11: Sổ tay chuyển từ bảng DB sang tệp tĩnh (id uuid → slug, ảnh bìa đổi đường dẫn). Danh sách cache cũ vẫn trỏ
            //     ảnh về địa chỉ cũ nên hiện ô ảnh vỡ. Bust, và từ nay các truy vấn Sổ tay KHÔNG được lưu bền (xem
            //     dehydrateOptions) vì dữ liệu tĩnh, đã có cache HTTP.
            // v12: dữ liệu trang dòng họ / link chia sẻ có URL ảnh ký 1h mà cache bền giữ 24h → mở lại sau 1 giờ ảnh vỡ
            //     (InvalidJWT). Bust để bỏ bản cũ; từ nay các truy vấn này KHÔNG lưu bền (hasSignedUrls) và hết hạn sau 30 phút.
            // v13: chỉ mục xưng hô (kinship-index) thêm spouse_ids + birth_order. Cache cũ thiếu vợ / chồng nên dâu rể
            //     vẫn báo "không tìm thấy liên hệ".
            buster: "v13",
            dehydrateOptions: {
              shouldDehydrateQuery: (q) =>
                q.state.status === "success" &&
                !isStaticCustomsQuery(q.queryKey) &&
                !hasSignedUrls(q.queryKey),
            },
          }}
        >
          <I18nRoot>
            <App />
          </I18nRoot>
        </PersistQueryClientProvider>
      </Sentry.ErrorBoundary>
    </StrictMode>,
  );
}

// Nạp catalog của ngôn ngữ đang dùng TRƯỚC khi vẽ lần đầu (tránh nháy tiếng Việt rồi mới đổi).
// Khởi động KHÔNG ghi lựa chọn (chỉ khi người dùng chủ động đổi trong Tài khoản mới lưu).
activateLocale(detectLocale(), false).then(render, render);
