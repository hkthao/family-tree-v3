import { useId, type InputHTMLAttributes, type ReactNode } from "react";

import { IconCheck } from "@/components/icons";
import { CheckControl } from "@/components/ui/check-control";

import "./form.css";

type ChoiceRowProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  type?: "radio" | "checkbox";
  label: ReactNode;
  note?: ReactNode;
};

/** Hàng chọn với ô tích hoặc dấu chọn ở bên trái, dùng input gốc. */
export function ChoiceRow({
  type = "checkbox",
  label,
  note,
  className,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  ...props
}: ChoiceRowProps) {
  const id = useId();
  const noteId = note ? `${id}-note` : undefined;
  const inputProps = {
    ...props,
    "aria-labelledby": labelledBy ?? (props["aria-label"] ? undefined : id),
    "aria-describedby": [describedBy, noteId].filter(Boolean).join(" ") || undefined,
  };

  return (
    <label className={className ? `choice-row ${className}` : "choice-row"}>
      {type === "radio" ? (
        <>
          <input {...inputProps} type="radio" className="sr-only" />
          <span className="choice-row-mark" aria-hidden="true"><IconCheck /></span>
        </>
      ) : (
        <CheckControl {...inputProps} type="checkbox" />
      )}
      <span className="choice-row-copy">
        <span id={id}>{label}</span>
        {note && <span id={noteId} className="check-row-note">{note}</span>}
      </span>
    </label>
  );
}
