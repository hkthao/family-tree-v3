import { useState, type ReactNode } from "react";
import { t } from "@lingui/core/macro";

import { EmptyTreeActions } from "@/components/EmptyTreeActions";
import { ErrorState } from "@/components/ErrorState";
import { SpokeSpinner } from "@/components/SpokeSpinner";
import { StateCard } from "@/components/StateCard";
import { IconInfo, IconTree, IconX } from "@/components/icons";

import "./tree-screen.css";

export const TREE_FRAME_CLASS = "tree-stage-height tree-frame relative overflow-hidden rounded-[24px] border border-border bg-card";
export const TREE_MINIMAP_POSITION = "bottom-[60px] right-2.5";

/** Dòng thông tin / hướng dẫn trên khung cây; bấm × thì tắt hẳn trên máy này (nhớ riêng từng loại). */
export function TreeStatus({ children, id }: { children: ReactNode; id: "count" | "fan" | "ladder" | "lineage" | "relations" | "kinship" | "community" }) {
  const key = `family-tree:tree-status-hidden:${id}`;
  const [closed, setClosed] = useState<string | null>(null);
  let stored = false;
  try {
    stored = !!localStorage.getItem(key);
  } catch {
    // Trình duyệt chặn bộ nhớ: chỉ tắt trong lượt này.
  }
  if (stored || closed === key) return null;
  return (
    <div className="on-bg print-hide flex items-start gap-2 px-1.5 text-sm text-muted-foreground">
      <IconInfo aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {children}
      <button
        type="button"
        className="-my-1.5 ml-auto inline-flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-hover"
        aria-label={t`Tắt thông báo này`}
        title={t`Tắt thông báo này`}
        onClick={() => {
          try {
            localStorage.setItem(key, "1");
          } catch {
            // Bỏ qua.
          }
          setClosed(key);
        }}
      >
        <IconX aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

export function TreeLoading({ label = t`Đang tải cây…` }: { label?: string }) {
  return (
    <div className="tree-stage-height flex w-full flex-col items-center justify-end gap-3 pb-7 text-muted-foreground" role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      <SpokeSpinner />
      <div aria-hidden="true" className="tree-loading-cards flex w-full flex-1 flex-col items-center justify-between">
        {[0, 1, 2].map((row) => (
          <div key={row} className="contents">
            {row > 0 && <span className="w-px flex-1 bg-border" />}
            <div className="flex gap-7">
              <span className="h-[clamp(4rem,14.4dvh,7rem)] w-20 rounded-[14px] bg-muted/60" />
              <span className="h-[clamp(4rem,14.4dvh,7rem)] w-20 rounded-[14px] bg-muted/60" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TreeFallback({ clanId, canEdit, loading, error, onRetry, corner }: {
  clanId: string;
  canEdit: boolean;
  loading?: boolean;
  error?: unknown;
  onRetry: () => void;
  corner?: ReactNode;
}) {
  return (
    <div className="tree-pending-height relative grid place-items-center pb-7">
      {loading ? <TreeLoading /> : error ? (
        <ErrorState className="max-w-[400px]" error={error} onRetry={onRetry} />
      ) : (
        <StateCard
          className="max-w-[400px]"
          icon={<IconTree />}
          title={t`Chưa có dữ liệu`}
          description={canEdit
            ? t`Bắt đầu bằng cách thêm Thuỷ tổ và người thân, hoặc nhập gia phả từ tệp.`
            : t`Quản trị/biên tập viên sẽ thêm thành viên trước.`}
          actions={canEdit && <EmptyTreeActions clanId={clanId} layout="tree" />}
        />
      )}
      {corner}
    </div>
  );
}
