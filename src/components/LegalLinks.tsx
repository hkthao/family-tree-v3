import { Link } from "react-router-dom";

import { t } from "@lingui/core/macro";

/** Hai liên kết pháp lý (mở tab mới để không mất form đang điền). */
export function LegalLinks() {
  return (
    <>
      <Link
        to="/dieu-khoan-su-dung"
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary underline"
      >
        {t`Điều khoản sử dụng`}
      </Link>{" "}
      {t`và`}{" "}
      <Link
        to="/chinh-sach-rieng-tu"
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary underline"
      >
        {t`Chính sách quyền riêng tư`}
      </Link>
    </>
  );
}
