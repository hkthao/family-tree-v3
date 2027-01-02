import * as React from "react";

import { InCardContext } from "@/components/form/inCard";
import { ActionArea } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";
interface CardCtx {
  collapsible: boolean;
  open: boolean;
  toggle: () => void;
}
const CardContext = React.createContext<CardCtx | null>(null);

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Mặc định true: card có CardHeader + CardContent/CardFooter tự thu gọn / mở rộng được. */
  collapsible?: boolean;
  /** Trạng thái ban đầu của card thu gọn được. */
  defaultOpen?: boolean;
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  (
    { className, children, collapsible = true, defaultOpen = true, ...props },
    ref,
  ) => {
    const [open, setOpen] = React.useState(defaultOpen);
    // Chỉ thu gọn được khi có phần thân để ẩn (card chỉ có header thì thôi).
    const hasBody = React.Children.toArray(children).some(
      (c) =>
        React.isValidElement(c) &&
        (c.type === CardContent || c.type === CardFooter),
    );
    const ctx = React.useMemo<CardCtx>(
      () => ({
        collapsible: collapsible && hasBody,
        open,
        toggle: () => setOpen((o) => !o),
      }),
      [collapsible, hasBody, open],
    );
    return (
      <CardContext.Provider value={ctx}>
        <div
          ref={ref}
          className={cn(
            "rounded-[18px] bg-card text-card-foreground",
            className,
          )}
          {...props}
        >
          {/* Nhóm nằm trong thẻ chỉ để nhãn nhỏ, không dựng thẻ lồng thẻ. */}
          <InCardContext.Provider value>{children}</InCardContext.Provider>
        </div>
      </CardContext.Provider>
    );
  },
);
Card.displayName = "Card";

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { collapsedDescription?: string }
>(({ className, children, onClick, collapsedDescription, ...props }, ref) => {
  const descriptionId = React.useId();
  const ctx = React.useContext(CardContext);
  const collapsible = !!ctx?.collapsible;
  const closed = collapsible && !ctx!.open;
  return (
    <div
      ref={ref}
      className={cn(
        "relative flex flex-col gap-[3px] rounded-t-[18px] border-b px-3.5 pt-3.5 pb-[7px] [&:last-child]:rounded-b-[18px] [&:last-child]:border-b-0 [&:last-child]:pb-3.5",
        collapsible && "cursor-pointer pr-14",
        closed && "rounded-b-[18px] border-b-0 pb-3.5",
        className,
      )}
      onClick={(e) => {
        onClick?.(e);
        if (!collapsible || e.defaultPrevented) return;
        // Bấm vào nút/liên kết/ô nhập bên trong header thì không thu gọn.
        if (
          (e.target as HTMLElement).closest(
            "a,button,input,select,textarea,label",
          )
        )
          return;
        ctx!.toggle();
      }}
      {...props}
    >
      {children}
      {closed && collapsedDescription && (
        <p id={descriptionId} className="line-clamp-2 text-sm text-muted-foreground">
          {collapsedDescription}
        </p>
      )}
      {collapsible && (
        <button
          type="button"
          onClick={ctx!.toggle}
          aria-expanded={ctx!.open}
          aria-label={ctx!.open ? t`Thu gọn` : t`Mở rộng`}
          aria-describedby={closed && collapsedDescription ? descriptionId : undefined}
          className="absolute right-[9px] top-[9px] inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-hover"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d={ctx!.open ? "m18 15-6-6-6 6" : "m6 9 6 6 6-6"} />
          </svg>
        </button>
      )}
    </div>
  );
});
CardHeader.displayName = "CardHeader";

const CardTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn(
      "text-[17px] font-semibold leading-[1.35]",
      className,
    )}
    {...props}
  />
));
CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-[15px] text-muted-foreground sm:text-[13px]", className)}
    {...props}
  />
));
CardDescription.displayName = "CardDescription";

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, children, ...props }, ref) => {
  const ctx = React.useContext(CardContext);
  const closed = !!ctx?.collapsible && !ctx.open;
  return (
    <div
      ref={ref}
      className={cn("p-3.5", closed && "hidden", className)}
      {...props}
    >
      {children}
    </div>
  );
});
CardContent.displayName = "CardContent";

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => {
  const ctx = React.useContext(CardContext);
  const closed = !!ctx?.collapsible && !ctx.open;
  return (
    <ActionArea>
      <div
        ref={ref}
        className={cn(
          "mt-auto flex items-center justify-end gap-2 border-t px-3.5 py-1.5",
          closed && "hidden",
          className,
        )}
        {...props}
      />
    </ActionArea>
  );
});
CardFooter.displayName = "CardFooter";

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardDescription,
  CardContent,
};
