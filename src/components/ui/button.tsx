import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/** Máy tính: nút trong nội dung gọn 36px. Chân form / ngăn kéo tự giữ 44px; điện thoại luôn 44px. */
const COMPACT = "lg:min-h-9 lg:px-[14px] lg:py-[4px] lg:text-[14px]";

const buttonVariants = cva(
  [
    "ui-button inline-flex max-w-full cursor-pointer items-center justify-center gap-[6px] rounded-full border border-transparent",
    "whitespace-normal [overflow-wrap:anywhere] text-center text-[length:var(--control-font)] font-semibold leading-[1.3]",
    "[&>svg]:m-0 [&>svg]:shrink-0",
    "motion-safe:transition-[filter,transform,opacity] [@media(hover:hover)]:[&:not(:disabled)]:hover:brightness-[1.06]",
    "[&:not(:disabled)]:active:scale-[.98] [&:not(:disabled)]:active:opacity-[.85]",
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    "disabled:pointer-events-none disabled:cursor-default disabled:opacity-[.45]",
  ],
  {
    variants: {
      variant: {
        default: "border-[color:hsl(var(--primary))] bg-primary text-primary-foreground",
        // Nền đỏ đặc dành cho thao tác không hoàn tác được.
        destructive: "border-destructive bg-destructive text-destructive-foreground",
        "destructive-outline": "ui-button-delete border-input bg-del text-primary",
        outline: "border-input bg-card text-foreground",
        "destructive-ghost": "text-primary [@media(hover:hover)]:hover:bg-del",
        secondary: "bg-soft text-primary",
        ghost: "text-primary [@media(hover:hover)]:[&:not(:disabled)]:hover:bg-primary/10 [@media(hover:hover)]:aria-pressed:hover:!bg-primary",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        // Một cỡ duy nhất trên mọi màn, điện thoại lẫn máy tính (44px); tên cỡ chỉ còn để phân biệt nút chữ / nút icon.
        default: `ui-button-text min-h-[var(--control-h)] px-[16px] py-[6px] ${COMPACT}`,
        sm: `ui-button-text ui-button-sm min-h-[var(--control-h)] px-[16px] py-[6px] ${COMPACT}`,
        lg: "ui-button-text min-h-[var(--control-h)] px-[20px] py-[6px]",
        icon: "ui-button-icon size-[var(--control-h)] shrink-0",
        "icon-sm": "ui-button-icon size-[var(--control-h)] shrink-0",
      },
    },
    compoundVariants: [
      {
        variant: ["default", "outline", "ghost", "link", "destructive-outline"],
        className: "aria-pressed:border-[color:hsl(var(--primary))] aria-pressed:bg-primary aria-pressed:text-primary-foreground",
      },
    ],
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

/**
 * Cỡ nút mặc định của một VÙNG HÀNH ĐỘNG (thanh nút form, chân thẻ, nút ở tiêu đề trang).
 * Trong vùng đó mọi `<Button>` không tự khai `size` đều dùng cỡ này nên cả hàng luôn cùng
 * cỡ; nút ngoài vùng dùng cỡ mặc định.
 * `size` khai tường minh luôn thắng.
 */
const ButtonSizeContext = React.createContext<ButtonProps["size"]>(undefined);

/** Bọc một vùng hành động để mọi nút trong đó cùng cỡ `sm`. */
function ActionArea({ children }: { children: React.ReactNode }) {
  return (
    <ButtonSizeContext.Provider value="sm">
      {children}
    </ButtonSizeContext.Provider>
  );
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const areaSize = React.useContext(ButtonSizeContext);
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(
          buttonVariants({ variant, size: size ?? areaSize, className }),
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { ActionArea, Button, buttonVariants };
