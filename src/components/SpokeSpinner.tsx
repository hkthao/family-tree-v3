/** Vòng quay tám nan kiểu Apple (bản vẽ OKhungCho). Đứng yên khi người dùng tắt chuyển động. */
export function SpokeSpinner({ className = "size-7" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`motion-safe:animate-spin ${className}`} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d="M12 3v4" transform={`rotate(${i * 45} 12 12)`} opacity={(i + 1) / 8} />
      ))}
    </svg>
  );
}
