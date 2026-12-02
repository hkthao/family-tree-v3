import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";

import { IconCopy, IconDownload, IconShare2 } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichSelect } from "@/components/ui/rich-select";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { templatesByGenre } from "@/lib/cards/registry";
import { downloadBlob, nodeToPngBlob } from "@/lib/cards/exportCard";
import { ensureCardFontsLoaded } from "@/lib/cards/fonts";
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

import { t } from "@lingui/core/macro";

const THUMB_W = 64;
const TTL_DAYS = 90;

/**
 * Tab "Gửi thiệp" của mục Tết — MỘT luồng như artboard "Thiệp chúc Tết": thiệp xem trước, người gửi / người nhận, lời chúc gợi ý
 * theo vai vế (sửa được), hàng mẫu thiệp, rồi Tải ảnh / Sao chép link / Chia sẻ. Link gửi đi là /khoe/:token (mỗi thiệp một mã riêng):
 * người nhận mở link thấy trang "nhận thiệp". App không tự gửi — người gửi dán link vào Zalo, Facebook.
 */
export default function TetSendCard() {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const toast = useToast();
  const userId = user?.id ?? "";
  const isMember = effectiveRole(clan) !== null;
  const desktop = useMediaQuery(DESKTOP_QUERY);

  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [tone, setTone] = useState<GreetingTone>("warm");
  const [manualAudience, setManualAudience] = useState<GreetingAudience | "">(
    "",
  );
  const [pick, setPick] = useState(0);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [signature, setSignature] = useState<string | null>(null);
  const [templateId, setTemplateId] = useState("");
  const [format, setFormat] = useState<CardFormat>("vertical");
  const [busy, setBusy] = useState<"" | "download" | "link" | "share">("");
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

  const personOptions = useMemo(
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
  useEffect(() => setPick(0), [optionsKey]);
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
  const previewW = desktop ? 320 : 84;
  const scale = previewW / dim.w;

  async function exportPng(): Promise<Blob> {
    const node = exportRef.current;
    if (!node) throw new Error(t`Chưa tạo được ảnh.`);
    await ensureCardFontsLoaded();
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    return nodeToPngBlob(node, dim.w, dim.h);
  }

  /** Lưu ảnh + tạo link riêng cho thiệp này; trả về địa chỉ trang nhận thiệp. */
  async function publish(blob: Blob): Promise<string> {
    const token = makeShareToken();
    await publishKhoeCard({
      token,
      clanId: clan.id,
      personId: null,
      blob,
      title: cardData.title,
      subtitle: null,
      ttlDays: TTL_DAYS,
      greeting: {
        toPersonId: toId || null,
        toName: to?.full_name ?? "",
        fromName: from?.full_name ?? sig,
        message: draft,
      },
    });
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
        description: t`Dán vào Zalo hoặc Facebook để gửi. Link có hiệu lực ${TTL_DAYS} ngày.`,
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
  const btnClass =
    "min-w-0 flex-1 whitespace-nowrap px-2 text-[13px] sm:flex-none sm:px-3 sm:text-sm";
  const label = (text: string) => text;
  const iconCls = "mr-1 h-4 w-4 shrink-0 sm:mr-1.5";
  const actionsRow = (
    <div className="flex gap-2 sm:justify-end">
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
        {label(busy === "link" ? t`Đang tạo…` : t`Sao chép link`)}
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
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[auto_minmax(0,1fr)]">
      {/* Thiệp xem trước. Điện thoại: thanh nhỏ DÍNH dưới thanh trên cùng (thiệp thu nhỏ + nút), sửa gì cũng thấy ngay, không phải kéo lên. */}
      <div
        className={cn(
          desktop
            ? "flex justify-center lg:items-start lg:self-start"
            : "sticky top-[64px] z-20 -mx-3 flex items-center gap-3 border-b bg-background/95 px-3 py-2 backdrop-blur sm:-mx-4 sm:px-4",
        )}
      >
        <div
          className="shrink-0 overflow-hidden rounded-lg border shadow-lg"
          style={{ width: previewW, height: dim.h * scale }}
          data-testid="tet-card-preview"
        >
          <div
            style={{
              width: dim.w,
              height: dim.h,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
          >
            {tpl.render({ data: cardData, format })}
          </div>
        </div>
        {!desktop && (
          <div className="min-w-0 flex-1 space-y-2">
            <p className="line-clamp-2 text-xs text-muted-foreground">
              {to
                ? t`Gửi ${to.full_name}`
                : t`Chọn người nhận để tạo link thiệp.`}
            </p>
          </div>
        )}
      </div>

      <div className="min-w-0 space-y-4 rounded-lg border bg-card p-4">
        <p className="text-sm text-muted-foreground">
          {t`Chọn người gửi và người nhận, app suy ra cách xưng hô và gợi ý lời chúc theo vai vế. App không tự gửi: bạn tải ảnh hoặc sao chép link rồi gửi qua Zalo, Facebook.`}
        </p>
        {isLoading && (
          <p className="text-muted-foreground">{t`Đang tải danh bạ…`}</p>
        )}

        {data && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <RichSelect
              label={t`Người gửi`}
              ariaLabel={t`Người gửi`}
              value={fromId}
              onChange={setFromId}
              options={personOptions}
              searchable
              searchPlaceholder={t`Gõ tên để lọc (không cần dấu)`}
            />
            <RichSelect
              label={t`Người nhận`}
              ariaLabel={t`Người nhận`}
              value={toId}
              onChange={setToId}
              options={personOptions}
              searchable
              searchPlaceholder={t`Gõ tên để lọc (không cần dấu)`}
            />
          </div>
        )}

        {kin && kin.kind !== "same" && (
          <p className="text-sm">
            {kin.kind === "unrelated"
              ? t`Chưa xác định được quan hệ — chọn nhóm người nhận bên dưới.`
              : t`Người gửi gọi người nhận là “${kin.aCallsB}”.`}
          </p>
        )}

        {(toId || fromId) && (
          <div className="space-y-2">
            <Label>{t`Nhóm người nhận`}</Label>
            <div className="flex flex-wrap gap-2">
              {audiences.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={audience === a.id}
                  onClick={() =>
                    setManualAudience(
                      a.id === autoAudience && !manualAudience ? "" : a.id,
                    )
                  }
                  className={cn(
                    "min-h-10 rounded-full border px-3 text-sm",
                    audience === a.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card hover:border-primary",
                  )}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>{t`Giọng văn`}</Label>
            <Select
              value={tone}
              onChange={(e) => setTone(e.target.value as GreetingTone)}
              aria-label={t`Giọng văn`}
            >
              {tones.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </Select>
          </div>
          {options.length > 1 && (
            <div className="space-y-1.5">
              <Label>{t`Lời chúc gợi ý`}</Label>
              <Select
                value={String(Math.min(pick, options.length - 1))}
                onChange={(e) => setPick(Number(e.target.value))}
                aria-label={t`Lời chúc gợi ý`}
              >
                {options.map((o, i) => (
                  <option key={o} value={i}>
                    {`${i + 1}. ${o.length > 48 ? `${o.slice(0, 48)}…` : o}`}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="tet-wish">{t`Lời chúc (sửa được)`}</Label>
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
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="tet-sign">{t`Ký tên`}</Label>
            <Input
              id="tet-sign"
              value={sig}
              maxLength={40}
              onChange={(e) => setSignature(e.target.value)}
              placeholder={t`Ví dụ: Cháu Minh`}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t`Khổ thiệp`}</Label>
            <Select
              value={format}
              onChange={(e) => setFormat(e.target.value as CardFormat)}
              aria-label={t`Khổ thiệp`}
            >
              <option value="vertical">{t`Dọc (đăng story)`}</option>
              <option value="square">{t`Vuông (đăng tường)`}</option>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>{t`Mẫu thiệp`}</Label>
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

        <div className="space-y-2 border-t pt-4">
          {!canLink && (
            <p className="text-xs text-muted-foreground">
              {t`Chọn người nhận để tạo link thiệp (tải ảnh thì không cần).`}
            </p>
          )}
          {actionsRow}
        </div>
      </div>

      {/* Bản đầy đủ (ngoài màn hình) để xuất ảnh đúng cỡ */}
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
    </div>
  );
}
