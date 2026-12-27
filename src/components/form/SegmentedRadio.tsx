import "./form.css";

/** Thanh chọn một trong vài đoạn (bản vẽ OChonDoan); bên trong là radio nên bàn phím và trình đọc màn hình dùng như cũ. */
export function SegmentedRadio<T extends string>({ name, label, value, options, onChange, className, showLabel }: {
  /** Tên nhóm radio, phải riêng cho mỗi thanh. */
  name: string;
  /** Tên nhóm cho trình đọc màn hình; chỉ hiện khi `showLabel`. */
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
  className?: string;
  showLabel?: boolean;
}) {
  const group = (
    <div role="radiogroup" aria-label={label} className={`segmented-radio ${className ?? ""}`}>
      {options.map(([v, text]) => (
        <label key={v}>
          <input type="radio" className="sr-only" name={name} value={v} checked={value === v}
            onChange={() => onChange(v)} />
          <span>{text}</span>
        </label>
      ))}
    </div>
  );
  if (!showLabel) return group;
  return (
    <div className="space-y-1.5">
      <p aria-hidden="true" className="text-[15px] text-muted-foreground">{label}</p>
      {group}
    </div>
  );
}
