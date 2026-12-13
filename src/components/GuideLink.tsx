import { t } from "@lingui/core/macro";

/** "Hướng dẫn kết nối" dạng link chữ, đặt nối sau câu mô tả của trang. */
export function GuideLink({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="font-medium text-primary underline underline-offset-4 hover:no-underline"
    >
      {t`Hướng dẫn kết nối`}
    </button>
  );
}
