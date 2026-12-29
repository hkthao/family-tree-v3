import { OpenLinkButton } from "@/components/OpenLinkButton";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  CardDesignerShell,
  ScaledCard,
} from "@/components/cards/CardDesignerShell";
import { FilterableSelect } from "@/components/FilterableSelect";
import { KhoeOgImage } from "@/components/cards/KhoeOgImage";
import {
  IconCamera,
  IconCopy,
  IconDownload,
  IconScroll,
  IconShare2,
  IconTag,
} from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FieldRow } from "@/components/form/FieldRow";
import { TextField } from "@/components/form/TextField";
import { SelectRow } from "@/components/form/SelectRow";
import {
  downloadBlob,
  imageUrlToDataUrl,
  makeQrDataUrl,
  nodeToJpegBlob,
  nodeToPngBlob,
  sharePngBlob,
} from "@/lib/cards/exportCard";
import {
  CARD_FONTS,
  DEFAULT_CARD_FONT,
  ensureCardFontsLoaded,
} from "@/lib/cards/fonts";
import type { KhoeSeed } from "@/lib/cards/khoeSeed";
import { makeShareToken, publishKhoeCard } from "@/lib/cards/publishCard";
import { CARD_TEMPLATES, templatesByGenre } from "@/lib/cards/registry";
import {
  CARD_DIMENSIONS,
  CARD_GENRE_LABEL,
  type CardData,
  type CardFormat,
  type CardGenre,
} from "@/lib/cards/types";
import { getSignedPhotoUrl } from "@/lib/photoUpload";
import { unaccent } from "@/lib/unaccent";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";

export interface KhoeMember {
  id: string;
  full_name: string;
  photo_path?: string | null;
}

const GENRES = Object.keys(CARD_GENRE_LABEL) as CardGenre[];
const THUMB_W = 72;

/**
 * Trình thiết kế thiệp khoe / giới thiệu — TRANG RIÊNG (`/thiep/khoe/new`), cùng khung với trình thiết kế thiệp chúc
 * (CardDesignerShell). Ba bước: ① Kiểu (thể loại, khổ, mẫu) → ② Nội dung (ảnh, chữ) → ③ Gửi (hạn link, tải ảnh, chia sẻ, sao chép link).
 * Có `publish` thì là chế độ "khoe": khi tải / chia sẻ / chép link sẽ LƯU ảnh thiệp + tạo link công khai /khoe/:token (hạn ≤ 3 tháng),
 * QR trên thiệp trỏ về trang đó; không có thì chỉ xuất ảnh (QR trỏ `seed.shareUrl`).
 */
export default function KhoeCardEditor({
  clanId,
  clanName,
  seed,
  members,
  typeSlot,
  backTo,
}: {
  clanId: string;
  clanName: string;
  seed: KhoeSeed;
  members?: KhoeMember[];
  /** Ô chọn loại thiệp (Khoe / Mời góp) do trang cấp, đặt ở đầu bước 1. */
  typeSlot?: ReactNode;
  backTo: string;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [genre, setGenre] = useState<CardGenre>(seed.defaultGenre ?? "story");
  const [templateId, setTemplateId] = useState("");
  const [format, setFormat] = useState<CardFormat>("square");
  const [title, setTitle] = useState(seed.initialTitle);
  const [kicker, setKicker] = useState("");
  const [excerpt, setExcerpt] = useState(seed.initialExcerpt);
  const [titleFont, setTitleFont] = useState<string>(DEFAULT_CARD_FONT);
  const [busy, setBusy] = useState(false);
  const [ttlDays, setTtlDays] = useState(90);

  // Ảnh: URL có sẵn + ảnh trong kho riêng (ký khi vào trang).
  const [signedUrls, setSignedUrls] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    const paths = seed.photoPaths ?? [];
    if (!paths.length) return;
    void Promise.all(paths.map((p) => getSignedPhotoUrl(p))).then(
      (u) => alive && setSignedUrls(u.filter((x): x is string => !!x)),
    );
    return () => {
      alive = false;
    };
  }, [seed.photoPaths]);
  const photoUrls = useMemo(
    () => [...(seed.photoUrls ?? []), ...signedUrls],
    [seed.photoUrls, signedUrls],
  );
  const [photoIdx, setPhotoIdx] = useState(0);
  const [memberSearch, setMemberSearch] = useState("");
  const [pickedMemberId, setPickedMemberId] = useState<string | null>(null);
  const [pickedMemberUrl, setPickedMemberUrl] = useState<string | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const publish = seed.publish;
  // Token cố định cho trang này để QR khớp ảnh đã lưu.
  const [token] = useState(() => makeShareToken());
  const effectiveShareUrl = publish
    ? `${window.location.origin}/khoe/${token}`
    : (seed.shareUrl ?? "");

  const exportRef = useRef<HTMLDivElement>(null);
  const ogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = templatesByGenre(genre);
    setTemplateId((cur) =>
      list.some((x) => x.id === cur) ? cur : (list[0]?.id ?? ""),
    );
  }, [genre]);
  useEffect(() => {
    const tp = CARD_TEMPLATES.find((x) => x.id === templateId);
    if (tp) setKicker(tp.kicker);
  }, [templateId]);
  useEffect(() => {
    let alive = true;
    void makeQrDataUrl(effectiveShareUrl).then((d) => alive && setQrDataUrl(d));
    return () => {
      alive = false;
    };
  }, [effectiveShareUrl]);
  useEffect(() => {
    void ensureCardFontsLoaded();
  }, []);
  useEffect(() => {
    if (!pickedMemberId) {
      setPickedMemberUrl(null);
      return;
    }
    const m = members?.find((x) => x.id === pickedMemberId);
    if (!m?.photo_path) {
      setPickedMemberUrl(null);
      return;
    }
    let alive = true;
    void getSignedPhotoUrl(m.photo_path).then(
      (u) => alive && setPickedMemberUrl(u),
    );
    return () => {
      alive = false;
    };
  }, [pickedMemberId, members]);

  const photoUrl =
    pickedMemberUrl ?? (photoIdx >= 0 ? (photoUrls[photoIdx] ?? null) : null);
  useEffect(() => {
    let alive = true;
    if (!photoUrl) {
      setPhotoDataUrl(null);
      return;
    }
    void imageUrlToDataUrl(photoUrl).then((d) => alive && setPhotoDataUrl(d));
    return () => {
      alive = false;
    };
  }, [photoUrl]);

  const data: CardData = useMemo(
    () => ({
      clanName,
      title: title.trim() || seed.initialTitle,
      excerpt: excerpt.trim(),
      photoDataUrl,
      qrDataUrl,
      dateText: seed.dateText ?? null,
      statText: seed.statText ?? null,
      titleFont,
      kicker,
    }),
    [
      clanName,
      seed.initialTitle,
      seed.dateText,
      seed.statText,
      title,
      excerpt,
      photoDataUrl,
      qrDataUrl,
      titleFont,
      kicker,
    ],
  );
  const tpl =
    CARD_TEMPLATES.find((x) => x.id === templateId) ?? CARD_TEMPLATES[0];
  const dim = CARD_DIMENSIONS[format];
  const subtitle = publish?.subtitle ?? seed.dateText ?? null;

  async function exportPng(): Promise<Blob | null> {
    const node = exportRef.current;
    if (!node) return null;
    await ensureCardFontsLoaded();
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    return nodeToPngBlob(node, dim.w, dim.h);
  }

  /** Chế độ khoe: lưu ảnh thiệp + tạo/cập nhật link công khai trước khi chia sẻ (QR trên ảnh trỏ /khoe/:token quét được ngay). */
  async function ensurePublished(blob: Blob) {
    if (!publish) return;
    let ogBlob: Blob | null = null;
    try {
      if (ogRef.current)
        ogBlob = await nodeToJpegBlob(
          ogRef.current.firstElementChild as HTMLElement,
          1200,
          630,
        );
    } catch {
      ogBlob = null;
    }
    await publishKhoeCard({
      token,
      clanId,
      personId: publish.personId ?? null,
      blob,
      ogBlob,
      title: data.title,
      subtitle,
      ttlDays,
    });
    // Màn quản lý thiệp (hub Thiệp) đang cache danh sách: làm mới để thiệp vừa tạo hiện ngay.
    void qc.invalidateQueries({ queryKey: ["tet-sent-cards", clanId] });
  }

  async function run(kind: "share" | "download" | "link") {
    setBusy(true);
    try {
      const blob = await exportPng();
      if (!blob) throw new Error(t`Chưa tạo được ảnh.`);
      await ensurePublished(blob);
      if (kind === "share") {
        const res = await sharePngBlob(
          blob,
          `thiep-${tpl.id}.png`,
          `${data.title} — ${data.clanName}`,
        );
        if (res === "downloaded")
          toast.success(t`Đã tải ảnh — mở Zalo/Facebook để đăng.`);
        else if (res === "shared") toast.success(t`Đã mở chia sẻ`);
      } else if (kind === "download") {
        downloadBlob(blob, `thiep-${tpl.id}.png`);
        toast.success(t`Đã tải ảnh thiệp`);
      } else {
        await navigator.clipboard.writeText(effectiveShareUrl);
        toast.success(t`Đã chép link — dán vào Zalo/Facebook để chia sẻ.`);
      }
    } catch (e) {
      toast.error(t`Không tạo được thiệp`, {
        description: (e as Error).message,
      });
    } finally {
      setBusy(false);
    }
  }

  const STEPS = [t`Kiểu thiệp`, t`Nội dung`, t`Gửi`];
  const canNativeShare =
    typeof navigator !== "undefined" && "share" in navigator;
  const actions = (
    <div className="grid grid-cols-1 gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full whitespace-nowrap"
        disabled={busy}
        onClick={() => void run("download")}
      >
        <IconDownload className="mr-1.5 h-4 w-4 shrink-0" />
        {t`Tải ảnh`}
      </Button>
      {effectiveShareUrl && (
        <Button
          type="button"
          variant={canNativeShare ? "outline" : "default"}
          size="sm"
          className="w-full whitespace-nowrap"
          disabled={busy}
          onClick={() => void run("link")}
        >
          <IconCopy className="mr-1.5 h-4 w-4 shrink-0" />
          {busy ? t`Đang tạo…` : t`Sao chép link`}
        </Button>
      )}
      {!publish && effectiveShareUrl && (
        <OpenLinkButton url={effectiveShareUrl} variant="outline" />
      )}
      <Button
        type="button"
        size="sm"
        className="w-full whitespace-nowrap"
        disabled={busy}
        onClick={() => void run("share")}
      >
        <IconShare2 className="mr-1.5 h-4 w-4 shrink-0" />
        {t`Chia sẻ`}
      </Button>
    </div>
  );

  const pickedMember = members?.find((m) => m.id === pickedMemberId);

  return (
    <CardDesignerShell
      title={t`Tạo thiệp mới`}
      backTo={backTo}
      steps={STEPS}
      step={step}
      onStep={setStep}
      renderPreview={(w) => (
        <ScaledCard width={w} cardW={dim.w} cardH={dim.h} testId="card-preview">
          {tpl.render({ data, format })}
        </ScaledCard>
      )}
      mobileNote={
        <p className="line-clamp-2 text-xs text-muted-foreground">
          {data.title}
        </p>
      }
      lastActions={actions}
      offscreen={
        <>
          <div
            style={{
              position: "fixed",
              left: -100000,
              top: 0,
              pointerEvents: "none",
            }}
            aria-hidden="true"
          >
            <div ref={exportRef}>{tpl.render({ data, format })}</div>
          </div>
          {publish && (
            <div
              style={{
                position: "fixed",
                left: -100000,
                top: 0,
                pointerEvents: "none",
              }}
              aria-hidden="true"
            >
              <div ref={ogRef}>
                <KhoeOgImage
                  card={tpl.render({ data, format })}
                  cardW={dim.w}
                  cardH={dim.h}
                  clanName={data.clanName}
                  title={data.title}
                  subtitle={subtitle}
                />
              </div>
            </div>
          )}
        </>
      }
    >
      {step === 0 && (
        <>
          {typeSlot}
          <div className="grid grid-cols-1 gap-3">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="card-genre">{t`Bạn muốn khoe điều gì?`}</Label>
              <FilterableSelect
                id="card-genre"
                value={genre}
                onChange={(value) => setGenre(value as CardGenre)}
                options={GENRES.map((g) => ({ value: g, label: CARD_GENRE_LABEL[g] }))}
                emptyLabel={t`Chọn thể loại`}
                filterLabel={t`Tìm thể loại thiệp`}
                required
                aria-label={t`Bạn muốn khoe điều gì?`}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <SelectRow
                id="card-format"
                label={t`Khổ thiệp`}
                icon={<IconCamera />}
                value={format}
                onChange={(e) => setFormat(e.target.value as CardFormat)}
              >
                <option value="square">{t`Vuông (đăng tường)`}</option>
                <option value="vertical">{t`Dọc (story)`}</option>
              </SelectRow>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{t`Mẫu thiệp`}</Label>
            <div
              role="listbox"
              aria-label={t`Chọn mẫu`}
              className="flex flex-wrap gap-2"
            >
              {templatesByGenre(genre).map((tp) => {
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
                      "shrink-0 rounded-lg border-2 p-1 text-left",
                      active
                        ? "border-primary bg-background"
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
                        {tp.render({ data, format })}
                      </div>
                    </div>
                    <div className="mt-1 max-w-[72px] truncate text-xs font-medium leading-tight">
                      {tp.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {step === 1 && (
        <>
          {members && members.length > 0 && (
            <div className="space-y-2">
              <label className="text-sm font-medium">{t`Thành viên (lấy ảnh làm nền)`}</label>
              {pickedMemberId ? (
                <div className="flex items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
                  <span className="truncate">
                    {pickedMember?.full_name ?? "—"}
                    {!pickedMember?.photo_path && (
                      <span className="text-muted-foreground">{t` (chưa có ảnh)`}</span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPickedMemberId(null)}
                    className="shrink-0 text-primary hover:underline"
                  >
                    {t`Bỏ chọn`}
                  </button>
                </div>
              ) : (
                <>
                  <input
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder={t`Gõ tên để tìm thành viên…`}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  />
                  {memberSearch.trim() && (
                    <ul className="max-h-40 divide-y overflow-y-auto rounded-md border">
                      {members
                        .filter((m) =>
                          unaccent(m.full_name).includes(
                            unaccent(memberSearch),
                          ),
                        )
                        .slice(0, 30)
                        .map((m) => (
                          <li key={m.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setPickedMemberId(m.id);
                                setMemberSearch("");
                              }}
                              className="w-full px-3 py-2 text-left text-sm hover:bg-soft"
                            >
                              {m.full_name}
                              {!m.photo_path && (
                                <span className="text-muted-foreground">{t` · chưa có ảnh`}</span>
                              )}
                            </button>
                          </li>
                        ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          )}
          <div className="space-y-2">
            <label className="text-sm font-medium">{t`Dòng nhãn (vd "Tin vui dòng họ")`}</label>
            <TextField
              id="khoe-kicker"
              label={t`Dòng nhãn (vd "Tin vui dòng họ")`}
              icon={<IconTag />}
              value={kicker}
              onChange={(e) => setKicker(e.target.value)}
              maxLength={60}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">{t`Tiêu đề`}</label>
            <TextField
              id="khoe-title"
              label={t`Tiêu đề`}
              icon={<IconScroll />}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
            />
          </div>
          <div className="space-y-2">
            <FieldRow id="khoe-excerpt" label={t`Lời trích / mô tả`}>
            <Textarea
              id="khoe-excerpt"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              rows={3}
              maxLength={400}
            />
            </FieldRow>
          </div>
          {photoUrls.length > 0 && (
            <div className="space-y-2">
              <label className="text-sm font-medium">{t`Ảnh trên thiệp`}</label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPhotoIdx(-1)}
                  className={`grid h-14 w-14 place-items-center rounded-md border text-xs ${photoIdx === -1 ? "border-primary ring-2 ring-primary" : "hover:border-primary"}`}
                >
                  {t`Không`}
                </button>
                {photoUrls.map((u, i) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setPhotoIdx(i)}
                    className={`h-14 w-14 overflow-hidden rounded-md border ${photoIdx === i ? "border-primary ring-2 ring-primary" : "hover:border-primary"}`}
                  >
                    <img
                      src={u}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">{t`Kiểu chữ tiêu đề`}</label>
            <div className="flex flex-wrap gap-2">
              {CARD_FONTS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTitleFont(f.family)}
                  style={{ fontFamily: f.family }}
                  className={`rounded-md border px-3 py-1.5 text-base ${titleFont === f.family ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary"}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          {publish && (
            <div className="space-y-1.5">
              <span className="text-sm font-medium">{t`Link khoe có hạn`}</span>
              <div className="flex gap-2">
                {[
                  { d: 7, label: t`1 tuần` },
                  { d: 30, label: t`1 tháng` },
                  { d: 90, label: t`3 tháng` },
                ].map((o) => (
                  <button
                    key={o.d}
                    type="button"
                    onClick={() => setTtlDays(o.d)}
                    className={`flex-1 rounded-full border px-2 py-1.5 text-sm ${ttlDays === o.d ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary"}`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{t`Quét mã QR trên thiệp sẽ mở trang khoe này. Hết hạn link tự xoá.`}</p>
              <p className="text-xs text-muted-foreground">{t`Ảnh và tên trên thiệp sẽ công khai tới khi hết hạn; bạn có thể gỡ sớm.`}</p>
            </div>
          )}
          <Callout className="[&_p]:leading-relaxed">
            <p>
              <span className="font-medium text-foreground">{t`Điện thoại:`}</span>{" "}
              {t`bấm Chia sẻ để gửi thẳng tấm thiệp (ảnh) sang Zalo/Facebook.`}
            </p>
            <p>
              <span className="font-medium text-foreground">{t`Máy tính:`}</span>{" "}
              {t`bấm Tải ảnh rồi đăng lên Facebook như đăng ảnh thường (Facebook không cho gắn ảnh qua nút chia sẻ nhanh).`}
            </p>
          </Callout>
        </>
      )}
    </CardDesignerShell>
  );
}
