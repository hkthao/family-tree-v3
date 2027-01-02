import { useQuery, useQueryClient } from "@tanstack/react-query";
import { TextAreaField } from "@/components/form/TextAreaField";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  CardDesignerShell,
  ScaledCard,
} from "@/components/cards/CardDesignerShell";
import { IconCamera, IconCopy, IconDownload, IconPencil, IconShare2, IconSparkles, IconUser, IconUsers } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ChoiceRow } from "@/components/form/ChoiceRow";
import { FormSection } from "@/components/form/FormSection";
import { SelectRow } from "@/components/form/SelectRow";
import { RichSelect, type RichSelectOption } from "@/components/ui/rich-select";
import { useAuth } from "@/hooks/useAuth";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { templatesByGenre } from "@/lib/cards/registry";
import { downloadBlob, nodeToPngBlob } from "@/lib/cards/exportCard";
import { ensureCardFontsLoaded } from "@/lib/cards/fonts";
import {
  EMPTY_GREETING_DESIGN,
  type GreetingDesign,
} from "@/lib/cards/greetingDesign";
import { makeShareToken, publishKhoeCard } from "@/lib/cards/publishCard";
import {
  CARD_DIMENSIONS,
  type CardData,
  type CardFormat,
} from "@/lib/cards/types";
import { computeKinship } from "@/lib/kinship";
import {
  audienceFromTerm,
  fillGreeting,
  greetingsFor,
  selfTermFor,
  ZODIAC_GREETINGS,
  type GreetingAudience,
  type GreetingTone,
} from "@/lib/occasions/greetings";
import { queryKeys } from "@/lib/queries/keys";
import { getKinshipIndex } from "@/lib/queries/kinship";
import { cn } from "@/lib/utils";

import { TextField } from "@/components/form/TextField";
import { t } from "@lingui/core/macro";

const THUMB_W = 64;
const TTL_DAYS = 90;

/**
 * Trình thiết kế thiệp chúc — TRANG RIÊNG (`/thiep/new`, `/thiep/:cardId/edit`), không nằm trong khung tab của hub để có đủ chỗ vừa
 * xem thiệp vừa chỉnh. Một luồng: thiệp xem trước (dính khi cuộn), người gửi / người nhận, lời chúc gợi ý theo vai vế (sửa được),
 * mẫu thiệp, khổ; thanh hành động dính ở đáy: Tải ảnh / Sao chép link / Chia sẻ. Link gửi đi là /khoe/:token (mỗi thiệp một mã
 * riêng). Thiết kế được lưu cùng thiệp (card_shares.design) nên mở lại sửa được; sửa xong ghi đè ảnh theo cùng token → link cũ vẫn dùng.
 * App không tự gửi — người gửi dán link vào Zalo, Facebook.
 */
export default function TetCardEditor({
  cardId,
  token: savedToken,
  initial = EMPTY_GREETING_DESIGN,
}: {
  /** Có thì đang SỬA thiệp này; không có thì đang tạo mới. */
  cardId?: string;
  token?: string;
  initial?: GreetingDesign;
}) {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const toast = useToast();
  const userId = user?.id ?? "";
  const isMember = effectiveRole(clan) !== null;
  const navigate = useNavigate();
  const qc = useQueryClient();
  // Mã link của thiệp này: có sẵn khi sửa; khi tạo mới sinh ở lần tạo link đầu và giữ nguyên để các lần sau CẬP NHẬT cùng thiệp.
  const tokenRef = useRef<string | null>(savedToken ?? null);

  const [fromId, setFromId] = useState(initial.fromId);
  const [toId, setToId] = useState(initial.toId);
  const [tone, setTone] = useState<GreetingTone>(initial.tone);
  const [manualAudience, setManualAudience] = useState<GreetingAudience | "">(
    initial.manualAudience,
  );
  const [pick, setPick] = useState(initial.pick);
  const [edits, setEdits] = useState<Record<string, string>>(initial.edits);
  const [signature, setSignature] = useState<string | null>(initial.signature);
  const [templateId, setTemplateId] = useState(initial.templateId);
  const [format, setFormat] = useState<CardFormat>(initial.format);
  const [busy, setBusy] = useState<"" | "download" | "link" | "share">("");
  // Các bước của trình thiết kế (mỗi bước một nhóm điều khiển, đỡ phải cuộn). Sửa thiệp cũ thì vào thẳng bước Lời chúc.
  const STEPS = [t`Người nhận`, t`Lời chúc`, t`Mẫu thiệp`, t`Gửi`];
  const [step, setStep] = useState(cardId ? 1 : 0);
  const exportRef = useRef<HTMLDivElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.kinshipIndex(clan.id, userId),
    queryFn: () => getKinshipIndex(clan.id),
    enabled: !!userId && isMember,
    staleTime: 5 * 60_000,
  });

  const kin = useMemo(
    () =>
      data && fromId && toId ? computeKinship(fromId, toId, data.byId) : null,
    [data, fromId, toId],
  );
  const from = fromId ? data?.byId.get(fromId) : undefined;
  const to = toId ? data?.byId.get(toId) : undefined;
  const autoAudience = kin ? audienceFromTerm(kin.aCallsB) : null;
  const audience = manualAudience || autoAudience;

  const personOptions = useMemo<RichSelectOption<string>[]>(
    () => [
      { value: "", label: t`Chọn người…` },
      ...(data?.ordered ?? []).map((p) => ({
        value: p.id,
        label: p.full_name,
        description: p.birth_year ? String(p.birth_year) : undefined,
      })),
    ],
    [data],
  );

  const audiences: { id: GreetingAudience; label: string }[] = [
    { id: "ong_ba", label: t`Ông bà` },
    { id: "cha_me", label: t`Cha mẹ` },
    { id: "anh_chi_em", label: t`Anh chị em` },
    { id: "co_di_chu_bac", label: t`Cô dì chú bác` },
    { id: "nho_tuoi", label: t`Người nhỏ tuổi` },
    { id: "thay_co", label: t`Thầy cô` },
    { id: "dong_nghiep", label: t`Đồng nghiệp` },
    { id: "sep", label: t`Sếp` },
    { id: "ban_be", label: t`Bạn bè` },
    { id: "nguoi_yeu", label: t`Người yêu` },
  ];
  const tones: { id: GreetingTone; label: string }[] = [
    { id: "formal", label: t`Trang trọng` },
    { id: "warm", label: t`Thân mật` },
    { id: "funny", label: t`Vui` },
  ];

  const xung = audience
    ? selfTermFor(audience, kin?.bCallsA ?? "") || "mình"
    : "mình";
  const call = kin && kin.aCallsB !== "—" ? kin.aCallsB : (to?.full_name ?? "");
  const vars = { xungHo: xung, ten: call, nam: "Đinh Mùi 2027" };

  const suggestions = audience
    ? greetingsFor(audience, tone).map((g) => fillGreeting(g.text, vars))
    : [];
  const zodiac = ZODIAC_GREETINGS.filter((z) => z.tone === tone).map(
    (z) => z.text,
  );
  const options = [...suggestions, ...zodiac];
  const optionsKey = options.join("\n");
  const firstOptions = useRef(true);
  useEffect(() => {
    // Lần đầu giữ lời gợi ý đã chọn khi mở lại thiệp để sửa; về sau đổi người / giọng văn thì chọn lại từ đầu.
    if (firstOptions.current) {
      firstOptions.current = false;
      return;
    }
    setPick(0);
  }, [optionsKey]);
  const base = options[Math.min(pick, options.length - 1)] ?? "";
  const draft = edits[base] ?? base;

  // Ký tên: "Cháu Minh" (cách xưng + tên gọi của người gửi); sửa được. Chưa chọn người gửi thì để trống.
  const sigDefault = (() => {
    if (!from) return "";
    const last = from.full_name.trim().split(/\s+/).pop() ?? from.full_name;
    return xung && xung !== "mình"
      ? `${xung.charAt(0).toUpperCase()}${xung.slice(1)} ${last}`
      : from.full_name;
  })();
  const sig = signature ?? sigDefault;

  const templates = templatesByGenre("tet");
  const tpl = templates.find((x) => x.id === templateId) ?? templates[0];
  const dim = CARD_DIMENSIONS[format];
  const cardData: CardData = {
    clanName: sig || clan.name,
    title: t`Chúc mừng năm mới`,
    excerpt: draft,
    photoDataUrl: null,
    qrDataUrl: null,
  };

  async function exportPng(): Promise<Blob> {
    const node = exportRef.current;
    if (!node) throw new Error(t`Chưa tạo được ảnh.`);
    await ensureCardFontsLoaded();
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    return nodeToPngBlob(node, dim.w, dim.h);
  }

  /** Lưu ảnh + tạo link riêng cho thiệp này; trả về địa chỉ trang nhận thiệp. */
  async function publish(blob: Blob): Promise<string> {
    const token = (tokenRef.current ??= makeShareToken());
    const design: GreetingDesign = {
      v: 1,
      fromId,
      toId,
      tone,
      manualAudience,
      pick,
      edits,
      signature,
      templateId: tpl.id,
      format,
    };
    const { id } = await publishKhoeCard({
      token,
      clanId: clan.id,
      personId: null,
      blob,
      title: cardData.title,
      subtitle: null,
      ttlDays: TTL_DAYS,
      design,
      greeting: {
        toPersonId: toId || null,
        toName: to?.full_name ?? "",
        fromName: from?.full_name ?? sig,
        message: draft,
      },
    });
    // Màn quản lý thiệp (hub Thiệp) đang cache danh sách: làm mới để thiệp vừa tạo / sửa hiện ngay.
    void qc.invalidateQueries({ queryKey: ["tet-sent-cards", clan.id] });
    // Tạo mới xong thì chuyển sang địa chỉ SỬA của thiệp vừa tạo: bấm tiếp là cập nhật chính thiệp này, không đẻ thêm link.
    if (!cardId && id)
      navigate(`/clans/${clan.id}/thiep/${id}/edit`, { replace: true });
    return `${window.location.origin}/khoe/${token}`;
  }

  async function run(kind: "download" | "link" | "share") {
    setBusy(kind);
    try {
      const blob = await exportPng();
      if (kind === "download") {
        downloadBlob(blob, `thiep-chuc-tet-${tpl.id}.png`);
        toast.success(t`Đã tải ảnh thiệp.`);
        return;
      }
      const url = await publish(blob);
      if (kind === "share" && "share" in navigator) {
        await navigator
          .share({ title: cardData.title, text: draft, url })
          .catch(() => {});
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success(t`Đã sao chép link thiệp.`, {
        description: cardId
          ? t`Đã cập nhật thiệp; link cũ vẫn dùng được. Hiệu lực ${TTL_DAYS} ngày kể từ hôm nay.`
          : t`Dán vào Zalo hoặc Facebook để gửi. Link có hiệu lực ${TTL_DAYS} ngày.`,
      });
    } catch (e) {
      toast.error(t`Không tạo được thiệp`, {
        description: (e as Error).message,
      });
    } finally {
      setBusy("");
    }
  }

  if (!isMember)
    return (
      <p className="text-sm text-muted-foreground">
        {t`Bạn cần là thành viên dòng họ để gửi thiệp.`}
      </p>
    );

  const canLink = !!toId && !!draft.trim();
  const canNativeShare =
    typeof navigator !== "undefined" && "share" in navigator;

  const btnSize = "sm" as const;
  const btnClass = "w-full justify-center whitespace-nowrap px-3 text-sm";
  const label = (text: string) => text;
  const iconCls = "mr-1 h-4 w-4 shrink-0 sm:mr-1.5";
  const actionsRow = (
    <div className="grid w-full grid-cols-1 gap-2">
      <Button
        type="button"
        variant="outline"
        size={btnSize}
        className={btnClass}
        aria-label={t`Tải ảnh thiệp`}
        title={t`Tải ảnh thiệp`}
        disabled={!!busy || !draft.trim()}
        onClick={() => void run("download")}
      >
        <IconDownload className={iconCls} />
        <span className="sm:hidden">{t`Lưu ảnh`}</span>
        <span className="hidden sm:inline">{t`Tải ảnh thiệp`}</span>
      </Button>
      <Button
        type="button"
        variant={canNativeShare ? "outline" : "default"}
        size={btnSize}
        className={btnClass}
        aria-label={t`Sao chép link`}
        title={t`Sao chép link`}
        disabled={!!busy || !canLink}
        onClick={() => void run("link")}
      >
        <IconCopy className={iconCls} />
        {label(
          busy === "link"
            ? cardId
              ? t`Đang cập nhật…`
              : t`Đang tạo…`
            : cardId
              ? t`Cập nhật & sao chép link`
              : t`Sao chép link`,
        )}
      </Button>
      {canNativeShare && (
        <Button
          type="button"
          size={btnSize}
          className={btnClass}
          aria-label={t`Chia sẻ`}
          title={t`Chia sẻ`}
          disabled={!!busy || !canLink}
          onClick={() => void run("share")}
        >
          <IconShare2 className={iconCls} />
          {label(t`Chia sẻ`)}
        </Button>
      )}
    </div>
  );

  return (
    <CardDesignerShell
      title={cardId ? t`Sửa thiệp` : t`Tạo thiệp mới`}
      backTo={`/clans/${clan.id}/thiep`}
      steps={STEPS}
      step={step}
      onStep={setStep}
      renderPreview={(w) => (
        <ScaledCard
          width={w}
          cardW={dim.w}
          cardH={dim.h}
          testId="tet-card-preview"
        >
          {tpl.render({ data: cardData, format })}
        </ScaledCard>
      )}
      mobileNote={
        <p className="line-clamp-2 text-xs text-muted-foreground">
          {to ? t`Gửi ${to.full_name}` : t`Chọn người nhận để tạo link thiệp.`}
        </p>
      }
      lastActions={actionsRow}
      offscreen={
        <div
          style={{
            position: "fixed",
            left: -100000,
            top: 0,
            pointerEvents: "none",
          }}
          aria-hidden="true"
        >
          <div ref={exportRef}>{tpl.render({ data: cardData, format })}</div>
        </div>
      }
    >
      {step === 0 && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t`Chọn người gửi và người nhận, app suy ra cách xưng hô và gợi ý lời chúc theo vai vế.`}
          </p>
          {isLoading && (
            <p className="text-muted-foreground">{t`Đang tải danh bạ…`}</p>
          )}

          {data && (
            <FormSection>
              {personOptions.length < 5 ? (
                <SelectRow id="tet-from" icon={<IconUser />} label={t`Người gửi`} aria-label={t`Người gửi`} value={fromId} onChange={(e) => setFromId(e.target.value)}>
                  {personOptions.map((p) => <option key={p.value} value={p.value}>{p.description ? `${p.label} · ${p.description}` : p.label}</option>)}
                </SelectRow>
              ) : (
                <RichSelect
                  variant="row" searchable="always" id="tet-from" icon={<IconUser />} label={t`Người gửi`} ariaLabel={t`Tìm người gửi`}
                  value={fromId} onChange={setFromId} options={personOptions} placeholder={t`Chọn người…`}
                  searchPlaceholder={t`Gõ tên để lọc (không cần dấu)`}
                />
              )}
              {personOptions.length < 5 ? (
                <SelectRow id="tet-to" icon={<IconUsers />} label={t`Người nhận`} aria-label={t`Người nhận`} value={toId} onChange={(e) => setToId(e.target.value)}>
                  {personOptions.map((p) => <option key={p.value} value={p.value}>{p.description ? `${p.label} · ${p.description}` : p.label}</option>)}
                </SelectRow>
              ) : (
                <RichSelect
                  variant="row" searchable="always" id="tet-to" icon={<IconUsers />} label={t`Người nhận`} ariaLabel={t`Tìm người nhận`}
                  value={toId} onChange={setToId} options={personOptions} placeholder={t`Chọn người…`}
                  searchPlaceholder={t`Gõ tên để lọc (không cần dấu)`}
                />
              )}
            </FormSection>
          )}

          {kin && kin.kind !== "same" && (
            <p className="text-sm">
              {kin.kind === "unrelated"
                ? t`Chưa xác định được quan hệ — chọn nhóm người nhận bên dưới.`
                : t`Người gửi gọi người nhận là “${kin.aCallsB}”.`}
            </p>
          )}

          {(toId || fromId) && (
            <FormSection title={t`Nhóm người nhận`} icon={<IconUsers />} subtitle={t`Chọn ai nhận thiệp.`}>
              {audiences.map((a) => (
                <ChoiceRow
                  key={a.id}
                  checked={audience === a.id}
                  onChange={() =>
                    setManualAudience(
                      a.id === autoAudience && !manualAudience ? "" : a.id,
                    )
                  }
                  label={a.label}
                />
              ))}
            </FormSection>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <FormSection>
            <SelectRow
              id="tet-tone"
              icon={<IconSparkles />}
              label={t`Giọng văn`}
              value={tone}
              onChange={(e) => setTone(e.target.value as GreetingTone)}
            >
              {tones.map((x) => (
                <option key={x.id} value={x.id}>{x.label}</option>
              ))}
            </SelectRow>
            {options.length > 1 && options.length < 5 && (
              <SelectRow
                id="tet-greeting-pick"
                icon={<IconSparkles />}
                label={t`Lời chúc gợi ý`}
                required
                value={String(Math.min(pick, options.length - 1))}
                onChange={(e) => setPick(Number(e.target.value))}
              >
                {options.map((o, i) => <option key={i} value={String(i)}>{`${i + 1}. ${o}`}</option>)}
              </SelectRow>
            )}
            {options.length >= 5 && (
              <RichSelect
                variant="row"
                searchable
                id="tet-greeting-pick"
                icon={<IconSparkles />}
                label={t`Lời chúc gợi ý`}
                ariaLabel={t`Lời chúc gợi ý`}
                value={String(Math.min(pick, options.length - 1))}
                onChange={(value) => setPick(Number(value))}
                options={options.map((o, i) => ({ value: String(i), label: `${i + 1}. ${o}` }))}
              />
            )}
            <TextAreaField id="tet-wish" label={t`Lời chúc (sửa được)`}>
              <Textarea
                id="tet-wish"
                rows={4}
                value={draft}
                disabled={options.length === 0}
                placeholder={
                  audience
                    ? t`Chưa có lời chúc cho giọng này, thử giọng khác.`
                    : t`Chọn người nhận hoặc nhóm người nhận để có gợi ý lời chúc.`
                }
                onChange={(e) =>
                  setEdits((m) => ({ ...m, [base]: e.target.value }))
                }
              />
            </TextAreaField>
            <TextField
              id="tet-sign"
              icon={<IconPencil />}
              label={t`Ký tên`}
              value={sig}
              maxLength={40}
              onChange={(e) => setSignature(e.target.value)}
              placeholder={t`Ví dụ: Cháu Minh`}
            />
          </FormSection>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <FormSection>
            <SelectRow
              id="tet-format"
              icon={<IconCamera />}
              label={t`Khổ thiệp`}
              value={format}
              onChange={(e) => setFormat(e.target.value as CardFormat)}
            >
                <option value="vertical">{t`Dọc (đăng story)`}</option>
                <option value="square">{t`Vuông (đăng tường)`}</option>
            </SelectRow>
          </FormSection>

          <div className="space-y-1.5">
            <label className="block px-4 text-[15px] text-muted-foreground">{t`Mẫu thiệp`}</label>
            <div
              role="listbox"
              aria-label={t`Chọn mẫu`}
              className="flex max-w-full gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden"
            >
              {templates.map((tp) => {
                const sc = THUMB_W / dim.w;
                const active = tp.id === tpl.id;
                return (
                  <button
                    key={tp.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    title={tp.name}
                    onClick={() => setTemplateId(tp.id)}
                    className={cn(
                      "shrink-0 rounded-lg border-2 p-0.5",
                      active
                        ? "border-primary"
                        : "border-transparent hover:border-muted-foreground/40",
                    )}
                  >
                    <div
                      className="overflow-hidden rounded-md"
                      style={{ width: THUMB_W, height: dim.h * sc }}
                    >
                      <div
                        style={{
                          width: dim.w,
                          height: dim.h,
                          transform: `scale(${sc})`,
                          transformOrigin: "top left",
                          pointerEvents: "none",
                        }}
                      >
                        {tp.render({ data: cardData, format })}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <dl className="space-y-1.5 text-sm">
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-muted-foreground">{t`Gửi`}</dt>
              <dd className="min-w-0 truncate">{from?.full_name ?? "—"}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-muted-foreground">{t`Nhận`}</dt>
              <dd className="min-w-0 truncate">{to?.full_name ?? "—"}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-muted-foreground">{t`Lời chúc`}</dt>
              <dd className="line-clamp-3 min-w-0">{draft || "—"}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-muted-foreground">{t`Mẫu`}</dt>
              <dd className="min-w-0 truncate">
                {tpl.name} · {format === "vertical" ? t`Dọc` : t`Vuông`}
              </dd>
            </div>
          </dl>
          <p className="text-xs text-muted-foreground">
            {t`App không tự gửi: tải ảnh hoặc sao chép link rồi gửi qua Zalo, Facebook.`}
          </p>
          {!canLink && (
            <p className="text-xs text-muted-foreground">
              {t`Chọn người nhận để tạo link thiệp (tải ảnh thì không cần).`}
            </p>
          )}
        </div>
      )}
    </CardDesignerShell>
  );
}
