import { t } from "@lingui/core/macro";
import { useLingui } from "@lingui/react";
import { useId, useRef, useState, type DragEvent } from "react";

import { IconUpload } from "@/components/icons";
import { Callout } from "@/components/ui/callout";
import { cn } from "@/lib/utils";

type FileDropzoneProps = {
  extensions: readonly string[];
  file: File | null;
  onFileSelect: (file: File) => void;
  disabled?: boolean;
  label?: string;
};

function formatFileSize(bytes: number, locale: string) {
  const unit =
    bytes >= 1_000_000 ? "megabyte" : bytes >= 1_000 ? "kilobyte" : "byte";
  const divisor =
    unit === "megabyte" ? 1_000_000 : unit === "kilobyte" ? 1_000 : 1;
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit,
    maximumFractionDigits: 1,
  }).format(bytes / divisor);
}

export function FileDropzone({
  extensions,
  file,
  onFileSelect,
  disabled,
  label,
}: FileDropzoneProps) {
  const { i18n } = useLingui();
  const inputRef = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formats = extensions.join(", ");

  function select(files: FileList | null) {
    if (disabled || !files?.length) return;
    if (files.length > 1) {
      setError(t`Mỗi lần chỉ chọn một file.`);
      return;
    }
    const candidate = files[0];
    const filename = candidate.name;
    const lowerName = filename.toLowerCase();
    if (!extensions.some((ext) => lowerName.endsWith(ext.toLowerCase()))) {
      setError(
        t`Không thể chọn “${filename}”. Hãy chọn file có đuôi ${formats}.`,
      );
      return;
    }
    setError(null);
    onFileSelect(candidate);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    select(event.dataTransfer.files);
  }

  return (
    <div className="w-full min-w-0">
      <div
        onDragEnter={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          dragDepth.current += 1;
          setDragging(true);
        }}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = disabled ? "none" : "copy";
        }}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragging(false);
        }}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          type="file"
          accept={extensions.join(",")}
          hidden
          disabled={disabled}
          onChange={(event) => {
            select(event.currentTarget.files);
            event.currentTarget.value = "";
          }}
        />
        {/* Cả vùng là một nút: bấm / chạm / Enter để chọn, hoặc kéo file thả vào. */}
        <button
          type="button"
          className={cn(
            "flex min-h-40 w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-input bg-background p-4 text-center transition-colors hover:bg-muted/40 disabled:cursor-not-allowed disabled:opacity-50",
            dragging && !disabled && "border-primary bg-accent",
          )}
          disabled={disabled}
          aria-label={label ?? t`Chọn file`}
          aria-describedby={hintId}
          onClick={() => inputRef.current?.click()}
        >
          <IconUpload
            className="h-7 w-7 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="font-medium">{label ?? t`Chọn file`}</span>
          <span
            id={hintId}
            className="break-words text-sm text-muted-foreground"
          >
            {t`Hoặc kéo thả một file vào đây (${formats}).`}
          </span>
        </button>
      </div>
      <div role="status">
        {file && (
          <div className="mt-2">
            <p className="break-words font-medium">{file.name}</p>
            <p className="break-words text-sm text-muted-foreground">
              {formatFileSize(file.size, i18n.locale)} ·{" "}
              {file.name.slice(file.name.lastIndexOf(".")).toUpperCase()}
            </p>
          </div>
        )}
      </div>
      {error && (
        <Callout tone="danger" role="alert" className="mt-2 break-words">
          {error}
        </Callout>
      )}
    </div>
  );
}
