import type { ReactNode } from "react";

import { SectionCard } from "@/components/SectionCard";

export interface ChartDatum {
  label: string;
  value: number;
  /** Chữ hiện cho giá trị (mặc định: số kiểu Việt Nam). */
  text?: string;
}

const format = (n: number) => new Intl.NumberFormat("vi-VN").format(n);
/** Màu các miếng biểu đồ tròn (index.css), theo thứ tự cố định. */
const SLICE = (i: number) => `var(--chart-${(i % 5) + 1})`;

export interface CardProps {
  /** Khoá để nhớ thẻ đang thu gọn hay mở. */
  id: string;
  icon: ReactNode;
  title: string;
  hint?: string;
}

/**
 * Thẻ như ở trang Tổng quan (thu gọn / mở rộng được). Phần thân có chiều cao tối thiểu chung trên máy tính
 * và thẻ đang mở kéo cao bằng thẻ cạnh nó.
 */
export function StatCard({ id, icon, title, hint, summary, className = "", children }: CardProps & { summary: string; className?: string; children: ReactNode }) {
  return (
    <div className={`min-w-0 [&>section[data-open=true]]:h-full ${className}`}>
      <SectionCard id={`admin-stat-${id}`} icon={icon} title={title} description={summary} bodyClassName="p-3 sm:p-4 lg:flex lg:min-h-[21rem] lg:flex-col lg:justify-center">
        {hint && <p className="mb-3 text-sm text-muted-foreground">{hint}</p>}
        {children}
      </SectionCard>
    </div>
  );
}

const summaryOf = (data: ChartDatum[]) => data.map((d) => `${d.label}: ${d.text ?? format(d.value)}`).join(" · ");

/** Biểu đồ cột một màu: số ghi trên đầu cột, tên dưới chân — đọc được mà không cần rê chuột. */
export function ColumnChart({ data, ...card }: CardProps & { data: ChartDatum[] }) {
  const top = Math.max(1, ...data.map((d) => d.value));
  return (
    <StatCard {...card} summary={summaryOf(data)}>
      <ul className="grid auto-cols-fr grid-flow-col gap-1">
        {data.map((d) => (
          <li key={d.label} className="flex min-w-0 flex-col items-center">
            <div className="flex h-44 w-full flex-col items-center justify-end border-b">
              <span className="mb-1 text-[14px] font-semibold tabular-nums">{d.text ?? format(d.value)}</span>
              {d.value > 0 && (
                <div
                  aria-hidden="true"
                  className="min-h-[2px] w-6 rounded-t bg-primary"
                  style={{ height: `${(d.value / top) * 82}%` }}
                />
              )}
            </div>
            <span className="mt-1.5 w-full break-words text-center text-[13px] leading-snug text-muted-foreground">
              {d.label}
            </span>
          </li>
        ))}
      </ul>
    </StatCard>
  );
}

/** Đường bao một miếng tròn, góc tính theo phần (0–1) từ đỉnh, theo chiều kim đồng hồ. */
function slicePath(from: number, to: number): string {
  const at = (f: number) => {
    const a = f * 2 * Math.PI - Math.PI / 2;
    return `${50 + 50 * Math.cos(a)} ${50 + 50 * Math.sin(a)}`;
  };
  return `M50 50 L${at(from)} A50 50 0 ${to - from > 0.5 ? 1 : 0} 1 ${at(to)} Z`;
}

/** Biểu đồ tròn: tên, số và phần trăm ghi ở chú giải nên không phải phân biệt chỉ bằng màu. */
export function PieChart({ data, ...card }: CardProps & { data: ChartDatum[] }) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const percent = (v: number) => (total > 0 ? `${Math.round((v / total) * 100)}%` : "—");
  let done = 0;
  return (
    <StatCard {...card} summary={summaryOf(data)}>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <svg viewBox="0 0 100 100" className="size-40 shrink-0" aria-hidden="true">
          {total === 0 && <circle cx="50" cy="50" r="50" fill="hsl(var(--muted))" />}
          {data.map((d, i) => {
            if (!total || d.value <= 0) return null;
            const from = done;
            done += d.value / total;
            // Một miếng chiếm trọn hình thì cung tròn không vẽ được, dùng hình tròn.
            return d.value === total ? (
              <circle key={d.label} cx="50" cy="50" r="50" fill={SLICE(i)} />
            ) : (
              <path key={d.label} d={slicePath(from, done)} fill={SLICE(i)} stroke="hsl(var(--card))" strokeWidth="1.2">
                <title>{`${d.label}: ${d.text ?? format(d.value)}`}</title>
              </path>
            );
          })}
        </svg>
        <ul className="min-w-[13rem] flex-1 space-y-2">
          {data.map((d, i) => (
            <li key={d.label} className="flex items-baseline gap-2">
              <span aria-hidden="true" className="size-3 shrink-0 rounded-sm" style={{ background: SLICE(i) }} />
              <span className="min-w-0 flex-1 break-words text-[15px]">{d.label}</span>
              <span className="shrink-0 whitespace-nowrap tabular-nums">
                <span className="text-[15px] font-semibold">{d.text ?? format(d.value)}</span>
                <span className="ml-1.5 text-sm text-muted-foreground">{percent(d.value)}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </StatCard>
  );
}
