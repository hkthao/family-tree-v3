/** Kiểu chung của thanh trên và các menu thả xuống (bản vẽ OThanhApp, OMenuThem). */

export const HDR_FRAME =
  "app-frame container flex h-[56px] lg:h-[60px] items-center justify-between gap-2 px-[5px] sm:gap-2.5 sm:px-4";

/** Cụm nút nổi hình viên thuốc. */
export const HDR_GROUP =
  "inline-flex shrink-0 items-center rounded-full bg-card shadow-[0_1px_4px_rgba(0,0,0,.12)]";

/** Một nút tròn trong cụm; vùng chạm 44px, nền hover là vòng nhỏ hơn (36px) để còn lề trong cụm. */
export const HDR_BTN =
  "relative isolate h-11 w-10 shrink-0 items-center justify-center rounded-full before:absolute before:inset-x-0.5 before:inset-y-1 before:-z-10 before:rounded-full hover:before:bg-hover aria-expanded:before:bg-soft lg:w-11 lg:before:inset-x-1";

export const MENU_PANEL =
  "absolute right-0 top-full z-40 mt-1 w-max min-w-[236px] max-w-[calc(100vw-1rem)] rounded-[16px] border bg-card p-1.5 shadow-[0_14px_40px_rgba(33,22,19,.3)]";

export const MENU_ITEM =
  "flex min-h-[48px] w-full items-center gap-3 rounded-[11px] px-2.5 text-left text-base hover:bg-hover [&>svg]:size-5 [&>svg]:shrink-0";

export const MORE_MENU_PANEL =
  "absolute right-[11px] top-full z-40 mt-2.5 flex max-h-[calc(100dvh-4rem)] max-w-[calc(100vw-2rem)] flex-col gap-px overflow-y-auto [scrollbar-width:none] sm:right-0 rounded-[16px] bg-border shadow-[0_14px_40px_rgba(33,22,19,.3)]";

export const MORE_MENU_SECTION = "shrink-0 bg-card";

export const MORE_MENU_ITEM =
  "relative flex min-h-[48px] w-full items-center gap-1.5 px-4 text-left text-[17px] hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:text-[15px] [&>svg]:size-5 [&>svg]:shrink-0 [button+&]:before:pointer-events-none [button+&]:before:absolute [button+&]:before:right-[14px] [button+&]:before:left-[42px] [button+&]:before:top-0 [button+&]:before:border-t [button+&]:before:border-border";
