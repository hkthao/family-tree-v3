import type { ReactNode } from "react";

/**
 * Thẻ người gọn: ảnh bên trái, tên cạnh ảnh; bên dưới đủ các ô thông tin (ô chưa nhập hiện "—" để biết còn thiếu),
 * mỗi ô một dòng nhãn – giá trị, rộng thì nhiều cột; nút ở chân thẻ canh phải.
 */
export function PersonCard({
  avatar,
  name,
  subtitle,
  corner,
  fields,
  actions,
}: {
  avatar: ReactNode;
  name: string;
  subtitle?: ReactNode;
  /** Nút ở góc trên phải, vd. theo dõi. */
  corner?: ReactNode;
  fields: { label: string; value: ReactNode }[];
  /** Các nút ở chân thẻ. */
  actions?: ReactNode;
}) {
  return (
    <article className="overflow-hidden rounded-[18px] bg-card">
      <header className="flex items-center gap-3 px-3.5 py-2.5">
        <div className="shrink-0">{avatar}</div>
        <div className="min-w-0 flex-1">
          <h1 className="clan-name break-words text-[21px] font-bold leading-tight">{name}</h1>
          {subtitle && <p className="text-[15px] text-muted-foreground">{subtitle}</p>}
        </div>
        {corner && <div className="-mr-2 shrink-0 self-start">{corner}</div>}
      </header>
      <dl className="mx-3.5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,130px),1fr))] gap-x-4 border-t py-2 text-[15px] leading-snug">
        {fields.map((f) => (
          <div key={f.label} className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 py-0.5">
            <dt className="text-muted-foreground">{f.label}</dt>
            <dd className="min-w-0 break-words font-medium">{f.value || "—"}</dd>
          </div>
        ))}
      </dl>
      {actions && (
        <div className="flex flex-wrap justify-end gap-2 border-t px-3.5 py-1.5 empty:hidden [&>*]:h-11 [&>*]:rounded-full [&>*]:border-0 [&>*]:bg-transparent [&>*]:px-3 [&>*]:text-[16px] [&>*]:font-semibold [&>*]:text-primary [&>*]:shadow-none">
          {actions}
        </div>
      )}
    </article>
  );
}
