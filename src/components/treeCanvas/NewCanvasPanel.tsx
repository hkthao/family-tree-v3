import { ChoiceRow } from "@/components/form/ChoiceRow";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { useEffect, useState } from "react";

import { SidePanel } from "@/components/SidePanel";
import { IconFile, IconTree, IconUsers, IconX } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";

import { t } from "@lingui/core/macro";
export type NewCanvasKind = "members" | "blank";

/** Ngăn kéo "Tạo cây mới": đặt tên + chọn trang trống hoặc có sẵn thành viên. */
export function NewCanvasPanel({
  open,
  busy,
  warnUnsaved = false,
  onClose,
  onCreate,
}: {
  open: boolean;
  busy: boolean;
  warnUnsaved?: boolean;
  onClose: () => void;
  onCreate: (name: string, kind: NewCanvasKind) => void;
}) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<NewCanvasKind>("members");
  useEffect(() => {
    if (open) {
      setName("");
      setKind("members");
    }
  }, [open]);

  return (
    <SidePanel
      open={open}
      title={t`Tạo cây mới`}
      subtitle={t`Mỗi dòng họ có thể có nhiều cây (bố cục) riêng.`}
      onClose={onClose}
      guard={false}
    >
      <div className="flex flex-1 flex-col space-y-3">
        <FormSection title={t`Bắt đầu với`} icon={<IconTree />} subtitle={t`Chọn cách dựng cây mới.`} footer={warnUnsaved ? t`Thay đổi chưa lưu ở cây hiện tại sẽ không được giữ.` : undefined}>
          <TextField
            id="new-canvas-name"
            label={t`Tên cây`}
            icon={<IconTree />}
            value={name}
            maxLength={80}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            placeholder={t`VD: Phả đồ chi trưởng`}
          />
            {(
              [
                [
                  "members",
                  t`Mặc định có thành viên`,
                  t`Tự xếp toàn bộ gia phả theo đời, bạn chỉnh tiếp.`,
                ],
                [
                  "blank",
                  t`Trang trống hoàn toàn`,
                  t`Không có thẻ nào; kéo thành viên hoặc thẻ thiết kế sẵn từ bảng công cụ vào.`,
                ],
              ] as const
            ).map(([v, label, desc]) => (
              <ChoiceRow
                key={v}
                className="choice-row--icon"
                type="radio"
                name="new-kind"
                checked={kind === v}
                onChange={() => setKind(v)}
                label={<span className="flex items-center gap-2">{v === "members" ? <IconUsers aria-hidden="true" /> : <IconFile aria-hidden="true" />}{label}</span>}
                note={desc}
              />
            ))}
        </FormSection>
        <FormActions>
          <Button type="button" variant="outline" onClick={onClose}><IconX />{t`Huỷ`}</Button>
          <Button onClick={() => onCreate(name, kind)} disabled={busy}>
            {busy ? t`Đang tạo…` : t`Tạo`}
          </Button>
        </FormActions>
      </div>
    </SidePanel>
  );
}
