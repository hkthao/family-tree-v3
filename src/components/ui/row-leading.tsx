import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

export function RowLeading({ multiline, className, ...props }: ComponentPropsWithoutRef<"span"> & {
  multiline: boolean;
}) {
  return <span className={cn("shrink-0", multiline ? "self-start" : "self-center", className)} {...props} />;
}
