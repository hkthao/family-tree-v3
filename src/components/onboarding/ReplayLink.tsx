import { Trans } from "@lingui/react/macro";
import { Link } from "react-router-dom";

/** Link chữ nối trong đoạn mô tả để mở lại hướng dẫn (người lớn tuổi khó đoán icon "?"). */
export function ReplayLink({ to }: { to: string }) {
  return (
    <Link
      to={to}
      // py trên phần tử inline: vùng chạm cao hơn mà không giãn dòng.
      className="py-2 font-semibold text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {/* Giữ "ở đây" cùng một dòng. */}
      <Trans>Xem hướng dẫn ở đây</Trans>
    </Link>
  );
}
