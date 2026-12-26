import { lazyAs } from "@/lib/i18n/lazy";
import {
  IconBook,
  IconLayers,
  IconLink,
  IconList,
  IconScroll,
} from "@/components/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useState } from "react";

import { FilterableSelect } from "@/components/FilterableSelect";
import { friendlyError } from "@/components/ErrorState";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { normalizePostMarkdown } from "@/lib/postMarkdown";
import { BOOK_TEMPLATES, fillTemplate } from "@/lib/bookTemplates";
import { useConfirm } from "@/components/ConfirmDialog";
import {
  getClanBookTexts,
  saveClanBookTexts,
  EMPTY_BOOK_TEXTS,
  cleanBookTexts,
  type ClanBookTexts,
} from "@/lib/queries/clan-book";

import { t, msg } from "@lingui/core/macro";
const EMPTY = EMPTY_BOOK_TEXTS;
// Trình soạn / xem Markdown nặng → chỉ nạp khi mở form.
const MarkdownEditor = lazy(() => import("@/components/markdown/MarkdownEditor"));
const MarkdownView = lazy(() => import("@/components/markdown/MarkdownView"));

type TextKey = "preface" | "phaky" | "ngoai_pha" | "phu_khao";

const FIELDS: {
  key: TextKey;
  label: string;
  hint: string;
  placeholder: string;
  rows: number;
}[] = lazyAs<
  {
    key: TextKey;
    label: string;
    hint: string;
    placeholder: string;
    rows: number;
  }[]
>([
  {
    key: "preface",
    placeholder: msg`Vì sao làm phả, ai làm, làm thế nào; lời kêu gọi con cháu bổ sung; lời cảm ơn, ngày viết, người chủ trì…`,
    label: msg`Lời nói đầu`,
    hint: msg`Mục đích, lý do làm phả; ai làm, làm thế nào; ưu khuyết và lời kêu gọi hậu duệ bổ sung; lời cảm ơn, ngày viết, người chủ trì. Nên ngắn gọn, súc tích.`,
    rows: 7,
  },
  {
    key: "phaky",
    placeholder: msg`Thuỷ tổ và tổ quán; các chi, các đời; truyền thống lao động, văn hoá, học tập, yêu nước; đặc điểm và phương hướng của dòng họ…`,
    label: msg`Phả ký`,
    hint: msg`Lịch sử dòng họ: phát tích, vị tổ khai cơ và tiểu sử; tổ quán (địa lý, lịch sử xóm ấp, đình miếu); truyền thống lao động, văn hoá, yêu nước; đặc điểm dòng họ và phương hướng xây dựng dòng họ văn hoá. Số liệu nam/nữ, số đời, từng chi được sổ tự thêm từ dữ liệu. Hỗ trợ Markdown (## tiêu đề, - danh sách, > trích dẫn, **đậm**); xuống dòng để tách đoạn.`,
    rows: 14,
  },
  {
    key: "ngoai_pha",
    placeholder: msg`Nhà thờ họ, hội đồng gia tộc; các lễ cúng chính và văn khấn; ruộng hương hỏa, quỹ họ; mộ phần…`,
    label: msg`Ngoại phả`,
    hint: msg`Các lễ cúng chính và văn khấn; nhà thờ họ, hội đồng gia tộc; ruộng hương hỏa, kỵ điền. Ngày giỗ, quan hệ cưới gả, mộ phần được sổ tự lập từ dữ liệu.`,
    rows: 8,
  },
  {
    key: "phu_khao",
    placeholder: msg`Địa chí quê hương; đình, chùa, miếu mạo; chợ, bến đò; nghề truyền thống…`,
    label: msg`Phụ khảo`,
    hint: msg`Địa chí xóm ấp từ xưa đến nay, đình làng, chợ, bến đò, nghề truyền thống. Di sản đã nhập ở mục Di sản sẽ tự in kèm.`,
    rows: 8,
  },
]);

/** Soạn các phần văn bản của Sổ gia phả (lời nói đầu, phả ký, ngoại phả, phụ khảo). */
/** Icon từng ô (mọi ô nhập có icon — docs/design-language.md); tách khỏi FIELDS vì lazyAs xử lý chuỗi dịch. */
const FIELD_ICON: Record<TextKey, JSX.Element> = {
  preface: <IconBook />,
  phaky: <IconScroll />,
  ngoai_pha: <IconLink />,
  phu_khao: <IconList />,
};

export function BookTextsSection({
  clanId,
  clanName,
  canEdit,
  value,
  onChange,
}: {
  /** Chưa có khi đang tạo dòng họ: không lưu riêng, không dùng được AI. */
  clanId?: string;
  clanName: string;
  canEdit: boolean;
  /** Có truyền thì là ô điều khiển từ ngoài (form tạo mới): không tự lưu. */
  value?: ClanBookTexts;
  onChange?: (next: ClanBookTexts) => void;
}) {
  const controlled = value !== undefined && !!onChange;
  const confirm = useConfirm();
  const [tplPick, setTplPick] = useState<Record<string, string>>({});

  async function applyTemplate(field: TextKey) {
    const id = tplPick[field] ?? BOOK_TEMPLATES[0].id;
    const tpl = BOOK_TEMPLATES.find((x) => x.id === id);
    if (!tpl) return;
    if (form[field]?.trim()) {
      const ok = await confirm({
        title: t`Bạn có chắc muốn thay nội dung đang có bằng mẫu?`,
        confirmLabel: t`Dùng mẫu`,
        destructive: true,
      });
      if (!ok) return;
    }
    setForm((f) => ({ ...f, [field]: fillTemplate(tpl, clanName)[field] }));
  }

  const templatePicker = (field: TextKey) =>
    canEdit ? (
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <FilterableSelect
            className="h-10"
            icon={<IconLayers />}
            aria-label={t`Chọn mẫu`}
            value={tplPick[field] ?? BOOK_TEMPLATES[0].id}
            onChange={(v) => setTplPick({ ...tplPick, [field]: v })}
            options={BOOK_TEMPLATES.map((tpl) => ({
              value: tpl.id,
              label: t`Mẫu: ${tpl.name}`,
            }))}
            emptyLabel={t`Chọn mẫu`}
            filterLabel={t`Chọn mẫu`}
            required
          />
        </div>
        <Button
          size="sm"
          type="button"
          variant="outline"
          className="shrink-0"
          onClick={() => applyTemplate(field)}
        >
          {t`Dùng mẫu`}
        </Button>
      </div>
    ) : null;
  const qc = useQueryClient();
  const toast = useToast();
  const key = ["clan-book-texts", clanId];
  const { data } = useQuery({
    queryKey: key,
    queryFn: () => getClanBookTexts(clanId!),
    enabled: !controlled && !!clanId,
  });
  const [inner, setInner] = useState<ClanBookTexts>(EMPTY);

  useEffect(() => {
    if (!controlled) setInner(data ?? EMPTY);
  }, [data, controlled]);

  const form = controlled ? value! : inner;
  const setForm = (
    u: ClanBookTexts | ((f: ClanBookTexts) => ClanBookTexts),
  ) => {
    const next = typeof u === "function" ? u(form) : u;
    if (controlled) onChange!(next);
    else setInner(next);
  };

  const save = useMutation({
    mutationFn: () => {
      return saveClanBookTexts(
        clanId!,
        cleanBookTexts({
          preface: form.preface,
          phaky: form.phaky,
          ngoai_pha: form.ngoai_pha,
          phu_khao: form.phu_khao,
        }),
      );
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: key });
      toast.success(t`Đã lưu nội dung sổ gia phả`);
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: friendlyError(e) }),
  });

  // Nhúng trong form tạo dòng họ thì không được lồng thêm <form>.
  const Root = controlled ? "div" : "form";
  return (
    <Root
      className="space-y-6"
      {...(controlled
        ? {}
        : {
            onSubmit: (e: React.FormEvent) => {
              e.preventDefault();
              save.mutate();
            },
          })}
    >
      {FIELDS.map((f) => (
        <div key={f.key} className="space-y-1.5">
          <Label htmlFor={`book-${f.key}`} className="flex items-center gap-1.5 [&>svg]:h-4 [&>svg]:w-4">
            {FIELD_ICON[f.key]}
            {f.label}
          </Label>
          <p className="text-xs text-muted-foreground">{f.hint}</p>
          <Suspense fallback={<p className="text-sm text-muted-foreground">…</p>}>
            {canEdit ? (
              <MarkdownEditor
                value={form[f.key] ?? ""}
                onChange={(v) => setForm({ ...form, [f.key]: v })}
                height={Math.max(380, f.rows * 36)}
                preview="edit"
                placeholder={f.placeholder}
              />
            ) : (
              <MarkdownView source={normalizePostMarkdown(form[f.key] ?? "")} />
            )}
          </Suspense>
          {templatePicker(f.key)}
        </div>
      ))}
      {canEdit && !controlled ? (
        <div className="flex justify-end">
          <Button size="sm" type="submit" disabled={save.isPending}>
            {save.isPending ? t`Đang lưu…` : t`Lưu nội dung sổ`}
          </Button>
        </div>
      ) : null}
    </Root>
  );
}
