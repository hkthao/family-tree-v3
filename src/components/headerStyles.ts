/** Kiểu chung của thanh trên và các menu thả xuống (bản vẽ OThanhApp, OMenuThem). */

/** Cụm nút nổi hình viên thuốc. */
export const HDR_GROUP =
  "inline-flex shrink-0 items-center rounded-full bg-card shadow-[0_1px_4px_rgba(0,0,0,.12)]";

/** Một nút tròn trong cụm; cao 44px cho đủ vùng chạm. */
export const HDR_BTN =
  "relative h-11 w-10 shrink-0 items-center justify-center rounded-full hover:bg-soft lg:w-11";

export const MENU_PANEL =
  "absolute right-0 top-full z-40 mt-1 w-max min-w-[236px] max-w-[calc(100vw-1rem)] rounded-[16px] border bg-card p-1.5 shadow-[0_14px_40px_rgba(33,22,19,.3)]";

export const MENU_ITEM =
  "flex min-h-[48px] w-full items-center gap-3 rounded-[11px] px-2.5 text-left text-base hover:bg-soft [&>svg]:size-5 [&>svg]:shrink-0";
