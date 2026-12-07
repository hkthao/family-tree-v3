import { MosaicBoard } from "@/components/mosaic/MosaicBoard";
import { MosaicFrame } from "@/components/mosaic/MosaicFrame";
import type { MosaicTile } from "@/lib/queries/mosaics";

/** Phần của một mảnh mà bản xem trước cần (cả MosaicTile trong app lẫn mảnh từ trang chia sẻ đều thoả). */
export interface PreviewTile {
  position: number;
  caption: string | null;
  url: string | null;
}

/**
 * Bức ảnh ghép CHỈ XEM trong khung (puzzle dạng lưới) — DÙNG CHUNG cho thẻ "Ảnh gia đình" ở Tổng quan và mục ảnh ghép
 * của trang chia sẻ. `onSelect` có = bấm vào bức để mở trang chi tiết (Tổng quan).
 */
export function MosaicPreview({
  seed,
  cols,
  slots,
  tiles,
  onSelect,
  wide,
}: {
  seed: string;
  cols: number;
  slots: number;
  tiles: PreviewTile[];
  onSelect?: () => void;
  /** Rộng hết khung chứa (trang chia sẻ). */
  wide?: boolean;
}) {
  const full: MosaicTile[] = tiles.map((x, i) => ({
    id: `p${i}`,
    mosaic_id: seed,
    user_id: null,
    person_id: null,
    photo_path: "",
    caption: x.caption,
    position: x.position,
    status: "approved",
    url: x.url,
  }));
  return (
    <MosaicFrame wide={wide}>
      <MosaicBoard
        seed={seed}
        variant="grid"
        cols={cols}
        slots={slots}
        tiles={full}
        arrange={false}
        canMove={() => false}
        canAdd={false}
        onSelect={() => onSelect?.()}
        onAdd={() => undefined}
        onMove={() => undefined}
      />
    </MosaicFrame>
  );
}
