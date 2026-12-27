import { lazyAs } from "@/lib/i18n/lazy";
import {
  IconBook,
  IconLayers,
  IconLink,
  IconList,
  IconScroll,
} from "@/components/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useId, useState, type Dispatch, type SetStateAction } from "react";

import { FilterableSelect } from "@/components/FilterableSelect";
import { friendlyError } from "@/components/ErrorState";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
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

const GROUPED_TEXT = lazyAs<Record<TextKey, { hint: string; placeholder: string }>>({
  preface: {
    hint: msg`Mục đích, lý do làm phả; ai làm, làm thế nào; lời kêu gọi con cháu bổ sung; lời cảm ơn, ngày viết, người chủ trì.`,
    placeholder: msg`Vì sao làm phả, ai làm, làm thế nào…`,
  },
  phaky: {
    hint: msg`Lịch sử dòng họ: phát tích, vị tổ khai cơ, tổ quán, truyền thống. Số liệu được sổ tự thêm từ dữ liệu. Hỗ trợ Markdown.`,
    placeholder: msg`Thuỷ tổ và tổ quán; các chi, các đời…`,
  },
  ngoai_pha: {
    hint: msg`Các lễ cúng chính và văn khấn; nhà thờ họ, hội đồng gia tộc; ruộng hương hỏa. Ngày giỗ, mộ phần được sổ tự lập.`,
    placeholder: msg`Nhà thờ họ, các lễ cúng chính…`,
  },
  phu_khao: {
    hint: msg`Địa chí xóm ấp, đình làng, chợ, bến đò, nghề truyền thống. Di sản đã nhập sẽ tự in kèm.`,
    placeholder: msg`Địa chí quê hương; đình, chùa…`,
  },
});

export function BookTextsSection({
  clanId,
  clanName,
  canEdit,
  value,
  onChange,
  grouped = false,
}: {
  /** Chưa có khi đang tạo dòng họ: không lưu riêng, không dùng được AI. */
  clanId?: string;
  clanName: string;
  canEdit: boolean;
  /** Có truyền thì là ô điều khiển từ ngoài (form tạo mới): không tự lưu. */
  value?: ClanBookTexts;
  onChange?: Dispatch<SetStateAction<ClanBookTexts>>;
  grouped?: boolean;
}) {
  const id = useId();
  const controlled = value !== undefined && !!onChange;
  const confirm = useConfirm();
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
  const setForm = controlled ? onChange! : setInner;

  const matchingTemplate = (field: TextKey) =>
    BOOK_TEMPLATES.find((item) => fillTemplate(item, clanName)[field] === form[field]);

  async function selectTemplate(field: TextKey, templateId: string) {
    const template = BOOK_TEMPLATES.find((item) => item.id === templateId);
    if (templateId && !template) return;

    const current = form[field] ?? "";
    const matchesTemplate = matchingTemplate(field);

    if (template && current.trim() && !matchesTemplate) {
      const ok = await confirm({
        title: t`Bạn có chắc muốn thay nội dung đang có bằng mẫu?`,
        destructive: true,
      });
      if (!ok) return;
    }

    if (template || matchesTemplate) {
      const text = template ? fillTemplate(template, clanName)[field] : "";
      setForm((fields) => ({ ...fields, [field]: text }));
    }
  }

  const templatePickerLabel = (label: string) => t`Chọn mẫu cho ${label}`;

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
      className={grouped ? "clan-book-texts" : "space-y-6"}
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
          <Label htmlFor={canEdit ? `${id}-${f.key}` : undefined} className="flex items-center gap-1.5 [&>svg]:h-4 [&>svg]:w-4">
            {FIELD_ICON[f.key]}
            {f.label}
          </Label>
          <p id={`${id}-${f.key}-hint`} className={grouped ? "clan-field-note" : "text-xs text-muted-foreground"}>
            {grouped ? GROUPED_TEXT[f.key].hint : f.hint}
          </p>
          <Suspense fallback={<p className="text-sm text-muted-foreground">…</p>}>
            {canEdit ? (
              <MarkdownEditor
                value={form[f.key] ?? ""}
                onChange={(v) => setForm((current) => ({ ...current, [f.key]: v }))}
                height={grouped ? 180 : Math.max(380, f.rows * 36)}
                preview="edit"
                placeholder={grouped ? GROUPED_TEXT[f.key].placeholder : f.placeholder}
                textareaId={`${id}-${f.key}`}
                describedBy={`${id}-${f.key}-hint`}
                compactToolbar={grouped}
              />
            ) : (
              <MarkdownView source={normalizePostMarkdown(form[f.key] ?? "")} />
            )}
          </Suspense>
          {canEdit && (grouped ? (
            <Select
              className="clan-surface-select h-[50px]"
              icon={<IconLayers />}
              aria-label={templatePickerLabel(f.label)}
              value={matchingTemplate(f.key)?.id ?? ""}
              onChange={(e) => void selectTemplate(f.key, e.target.value)}
            >
              <option value="">{t`Không dùng mẫu`}</option>
              {BOOK_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>{t`Mẫu: ${tpl.name}`}</option>
              ))}
            </Select>
          ) : (
            <FilterableSelect
              className="h-10"
              icon={<IconLayers />}
              aria-label={templatePickerLabel(f.label)}
              value={matchingTemplate(f.key)?.id ?? ""}
              onChange={(v) => void selectTemplate(f.key, v)}
              options={BOOK_TEMPLATES.map((tpl) => ({
                value: tpl.id,
                label: t`Mẫu: ${tpl.name}`,
              }))}
              emptyLabel={t`Không dùng mẫu`}
              filterLabel={t`Chọn mẫu`}
            />
          ))}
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
