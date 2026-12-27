/** Chữ hướng dẫn: phần trong “ngoặc kép” (tên nút, tên ô) được in đậm. `plain` = chỉ đậm, không tô nền. */
export function GuideText({ text, plain = false }: { text: string; plain?: boolean }) {
  return text.split(/(“[^”]+”)/u).map((part, index) =>
    index % 2 === 0 ? part : (
      <strong key={index} className={plain ? "font-bold" : "rounded bg-muted px-0.5 font-bold text-foreground"}>
        {part}
      </strong>
    ),
  );
}
