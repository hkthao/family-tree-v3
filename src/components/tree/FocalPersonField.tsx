import type { ComponentProps, Ref } from "react";

import { t } from "@lingui/core/macro";

import { PersonSelect } from "@/components/PersonSelect";
import { RefreshButton } from "@/components/RefreshButton";
import { IconSliders } from "@/components/icons";

type Props = Omit<ComponentProps<typeof PersonSelect>, "rightSlot" | "slots" | "className"> & {
  /** Nút làm mới dữ liệu (trang công khai không có). */
  refresh?: { clanId: string; cachedVersion: number | null };
  panel: { open: boolean; onClick: () => void; ref?: Ref<HTMLButtonElement> };
};

/** Ô chọn người của màn Cây, giống nhau ở mọi kiểu cây: tên, mũi tên, làm mới, tuỳ chọn. */
export function FocalPersonField({ refresh, panel, ...select }: Props) {
  return (
    <PersonSelect
      {...select}
      slots={refresh ? 2 : 1}
      // Có nút × (đang chọn một người) thì chừa thêm chỗ, tên dài không đè lên nút.
      className={refresh ? (select.placeholder !== undefined && select.value ? "pr-[10.5rem]" : "pr-[7.5rem]") : undefined}
      rightSlot={
        <>
          {refresh && (
            <RefreshButton
              {...refresh}
              compact
              className="h-8 w-11 border-0 bg-transparent text-muted-foreground shadow-none hover:bg-hover"
            />
          )}
          <button
            ref={panel.ref}
            type="button"
            className={`inline-flex h-8 w-11 items-center justify-center rounded-full hover:bg-hover ${panel.open ? "text-primary" : "text-muted-foreground"}`}
            onClick={panel.onClick}
            aria-haspopup="dialog"
            aria-expanded={panel.open}
            aria-label={t`Tuỳ chọn`}
            title={t`Tuỳ chọn`}
          >
            <IconSliders aria-hidden="true" className="size-4" />
          </button>
        </>
      }
    />
  );
}
