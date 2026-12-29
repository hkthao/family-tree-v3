import type { ReactNode } from "react";

import { TextAreaField } from "@/components/form/TextAreaField";
import { Textarea, type TextareaProps } from "@/components/ui/textarea";
import { t } from "@lingui/core/macro";

/**
 * Ô nhiều dòng trình bày giống `Input` có icon: nhãn thường ở trên, icon nằm trong ô,
 * sát mép trái và canh theo dòng đầu (không canh giữa như Input vì ô cao nhiều dòng).
 */
export function IconTextarea({
  id,
  label,
  icon,
  className,
  ...props
}: Omit<TextareaProps, "label" | "icon"> & {
  id: string;
  label: string;
  icon: ReactNode;
}) {
  // Giữ API cũ của component mosaic nhưng dùng đúng hàng textarea chung của app.
  return (
    <TextAreaField id={id} label={label} icon={icon}>
      <Textarea {...props} id={id} className={className} placeholder={props.placeholder ?? t`Chạm để nhập`} />
    </TextAreaField>
  );
}
