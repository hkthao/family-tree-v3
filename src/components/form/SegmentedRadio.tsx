import "./form.css";

/** Thanh chọn một trong vài đoạn (bản vẽ OChonDoan); bên trong là radio nên bàn phím và trình đọc màn hình dùng như cũ. */
export function SegmentedRadio<T extends string>({ name, label, value, options, onChange, className }: {
  /** Tên nhóm radio, phải riêng cho mỗi thanh. */
  name: string;
  /** Tên nhóm cho trình đọc màn hình (không hiện). */
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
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
}
