import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Đường kẻ mảnh giữa các dòng, bắt đầu từ cột nội dung (kiểu danh sách nhóm của Apple). */
const LINE =
  "[&>*+*]:relative [&>*+*]:before:pointer-events-none [&>*+*]:before:absolute [&>*+*]:before:right-3.5 [&>*+*]:before:top-0 [&>*+*]:before:border-t-[0.5px] [&>*+*]:before:border-[color:var(--ke)] [&>*+*]:before:content-['']";

const INSET = {
  /** Dòng chỉ có chữ. */
  text: "[&>*+*]:before:left-3.5",
  /** Dòng có ô biểu tượng 32px đứng trước chữ. */
  icon: "[&>*+*]:before:left-[60px]",
};

/** Một thẻ chung chứa các dòng của danh sách. */
export function DividedList({
  as: Tag = "div",
  inset = "text",
  className,
  children,
  ...rest
}: {
  as?: "div" | "ul" | "nav";
  inset?: keyof typeof INSET;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
}) {
  return (
    <Tag className={cn("apple-lines overflow-hidden rounded-[18px] bg-card", LINE, INSET[inset], className)} {...rest}>
      {children}
    </Tag>
  );
}
