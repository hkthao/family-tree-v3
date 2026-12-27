import type { ReactNode } from "react";

/**
 * Thẻ người kiểu danh thiếp: ảnh, tên, vài thông tin chính chia hai cột và hàng nút.
 * Thông tin chưa nhập vẫn hiện "—" để người xem biết còn thiếu gì.
 */
export function PersonCard({
  avatar,
  name,
  chips,
  subtitle,
  corner,
  fields,
  actions,
}: {
  avatar: ReactNode;
  name: string;
  chips?: ReactNode;
  subtitle?: ReactNode;
  /** Nút ở góc trên phải, vd. theo dõi. */
  corner?: ReactNode;
  fields: { label: string; value: ReactNode }[];
  /** Các nút ở đáy thẻ, chia đều bề ngang. */
  actions?: ReactNode;
}) {
  return (
    <article className="overflow-hidden rounded-[18px] border-t-4 border-primary bg-card">
      <header className="relative flex flex-col items-center gap-2 px-3.5 pb-3.5 pt-[18px] text-center">
        {avatar}
        <div className="w-full min-w-0 space-y-0.5">
          <h1 className="clan-name break-words text-[21px] font-bold leading-tight">
            {name}
          </h1>
          {chips}
          {subtitle && (
            <p className="text-[15px] text-muted-foreground">{subtitle}</p>
          )}
        </div>
        {corner && <div className="absolute right-2 top-2">{corner}</div>}
      </header>
      <dl className="ml-3.5 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t py-3 pr-3.5">
        {fields.map((f) => (
          <div key={f.label} className="min-w-0">
            <dt className="text-[15px] text-muted-foreground">{f.label}</dt>
            <dd className="break-words">{f.value || "—"}</dd>
          </div>
        ))}
      </dl>
      {actions && (
        <div className="ml-3.5 flex divide-x border-t empty:hidden [&>*]:h-12 [&>*]:min-w-0 [&>*]:flex-1 [&>*]:rounded-none [&>*]:border-y-0 [&>*]:border-r-0 [&>*]:bg-transparent [&>*]:text-[17px] [&>*]:font-semibold [&>*]:text-primary [&>*]:shadow-none [&>*:first-child]:border-l-0">
          {actions}
        </div>
      )}
    </article>
  );
}
