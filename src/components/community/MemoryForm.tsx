import { useMutation } from "@tanstack/react-query";
import { TextAreaField } from "@/components/form/TextAreaField";
import { CaptchaNotice } from "@/components/CaptchaNotice";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { useToast } from "@/components/Toast";
import {
  IconBook,
  IconCalendar,
  IconCamera,
  IconMapPin,
  IconLink,
  IconUser,
  IconUsers,
  IconX,
  IconCheck,
  IconGlobe,
  IconGrave,
} from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { Textarea } from "@/components/ui/textarea";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { CheckRow } from "@/components/form/CheckRow";
import { ChoiceRow } from "@/components/form/ChoiceRow";
import { ActionRow } from "@/components/form/ActionRow";
import { track } from "@/lib/analytics";
import { compressMemoryPhoto, uploadMemoryMedia } from "@/lib/photoUpload";
import {
  submitContribution,
  submitGuestContribution,
  type EditPersonChanges,
} from "@/lib/queries/contributions";
import {
  PHOTO_IDENTIFY_ENABLED,
  createMemory,
  readGuestProfile,
  saveGuestProfile,
  submitGuestMemory,
  type MemoryStatus,
} from "@/lib/queries/community";

import { t } from "@lingui/core/macro";

/** "memory" = câu chuyện và ảnh (chung một form); "info" = đề xuất sửa thông tin. */
type Mode = "memory" | "info";

/** Thông tin hiện có của người được nhắc — điền sẵn cho loại "Sửa thông tin" (chỉ gửi ô bị sửa). */
export interface PersonFacts {
  full_name: string;
  is_living: boolean;
  birth_date?: string | null;
  death_date?: string | null;
  birth_place?: string | null;
  burial_place?: string | null;
  death_anniv_lunar_month?: number | null;
  death_anniv_lunar_day?: number | null;
}

interface BaseProps {
  clanId: string;
  personId: string | null;
  /** Tên người được kể — để câu hỏi gần gũi ("Bạn nhớ gì về cụ Tư?"). */
  personName?: string | null;
  /** Có thì hiện thêm loại "Sửa thông tin" (đề xuất sửa dữ kiện, luôn chờ admin xác nhận). */
  facts?: PersonFacts | null;
  /** Trả lời câu hỏi (P1 "Hỏi ông bà"): form tối giản — câu hỏi + một ô chữ (nói qua micro bàn phím). */
  questionId?: string | null;
  questionText?: string | null;
  onDone: (status: MemoryStatus) => void;
  onCancel?: () => void;
  /** Cố định loại đóng góp; bỏ trống thì người dùng tự chọn (khi người được nhắc có dữ kiện để sửa). */
  only?: Mode;
  /** Hàng đặt đầu nhóm form, vd. ô "Về ai?". */
  leading?: ReactNode;
}

type Props =
  | (BaseProps & { mode: "member"; userId: string })
  | (BaseProps & { mode: "guest"; token: string });

/** Link ngoài hợp lệ: chỉ https. */
function normalizeHttps(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Form kể một ký ức về một người — dùng chung cho thành viên (ghi thẳng, tải tệp lên storage)
 * và khách qua link (gửi edge function community-submit). Chỉ hỏi những gì cần: kể chuyện / ảnh /
 * ghi âm, thêm tuỳ chọn năm · nơi chốn · biết từ đâu — các mốc này để sau ghép tiểu sử / video ký ức.
 */
export function MemoryForm(props: Props) {
  const toast = useToast();
  const isGuest = props.mode === "guest";
  const openedAt = useRef(performance.now());
  const [chosen, setChosen] = useState<Mode>(props.only ?? "memory");
  // Ảnh nhờ cả nhà nhận diện người trong ảnh (P2) — chỉ thành viên đặt.
  const [identify, setIdentify] = useState(false);
  const [body, setBody] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  // Ảnh: mặc định DÁN LINK (Google Photos, Drive) — không tốn ổ cứng server; tải tệp lên là lựa chọn phụ.
  const [mediaSource, setMediaSource] = useState<"file" | "link">("link");
  const [linkUrl, setLinkUrl] = useState("");
  const [year, setYear] = useState("");
  const [place, setPlace] = useState("");
  const [source, setSource] = useState("");
  const guestDefaults = isGuest
    ? readGuestProfile()
    : { name: "", relation: "" };
  const [name, setName] = useState(guestDefaults.name);
  const [relation, setRelation] = useState(guestDefaults.relation);
  const [showOnShare, setShowOnShare] = useState(isGuest);
  const answering = !!props.questionId;
  const hasPhoto = !answering && (mediaSource === "link" ? !!linkUrl.trim() : !!photo);
  const kind: "story" | "photo" | "info" = chosen === "info" ? "info" : hasPhoto ? "photo" : "story";
  const [allowAi, setAllowAi] = useState(true);
  const [website, setWebsite] = useState("");
  // "Sửa thông tin": điền sẵn giá trị hiện có, chỉ ô bị sửa mới thành đề xuất.
  const f = props.facts;
  const yearOf = (d?: string | null) => d?.slice(0, 4) ?? "";
  const [fName, setFName] = useState(f?.full_name ?? "");
  const [fDeceased, setFDeceased] = useState(f ? !f.is_living : false);
  const [fBirthYear, setFBirthYear] = useState(yearOf(f?.birth_date));
  const [fDeathYear, setFDeathYear] = useState(yearOf(f?.death_date));
  const [fAnnivDay, setFAnnivDay] = useState(
    f?.death_anniv_lunar_day ? String(f.death_anniv_lunar_day) : "",
  );
  const [fAnnivMonth, setFAnnivMonth] = useState(
    f?.death_anniv_lunar_month ? String(f.death_anniv_lunar_month) : "",
  );
  const [fBirthPlace, setFBirthPlace] = useState(f?.birth_place ?? "");
  const [fBurialPlace, setFBurialPlace] = useState(f?.burial_place ?? "");

  function buildFactChanges(): {
    changes: EditPersonChanges;
    original: Partial<EditPersonChanges>;
  } {
    const changes: EditPersonChanges = {};
    const original: Partial<EditPersonChanges> = {};
    if (!f) return { changes, original };
    const yr = (v: string, label: string) => {
      if (!v) return null;
      const n = Number(v);
      if (!Number.isInteger(n) || n < 1000 || n > 2200)
        throw new Error(t`${label} không hợp lệ`);
      return `${v}-01-01`;
    };
    if (fName.trim() && fName.trim() !== f.full_name) {
      changes.full_name = fName.trim();
      original.full_name = f.full_name;
    }
    if (fDeceased !== !f.is_living) {
      changes.is_living = !fDeceased;
      original.is_living = f.is_living;
    }
    if (fBirthYear !== yearOf(f.birth_date)) {
      changes.birth_date = yr(fBirthYear, t`Năm sinh`);
      changes.birth_date_precision = changes.birth_date ? "year" : null;
      original.birth_date = f.birth_date ?? null;
    }
    if (fDeceased && fDeathYear !== yearOf(f.death_date)) {
      changes.death_date = yr(fDeathYear, t`Năm mất`);
      changes.death_date_precision = changes.death_date ? "year" : null;
      original.death_date = f.death_date ?? null;
    }
    const dayN = fAnnivDay ? Number(fAnnivDay) : null;
    const monN = fAnnivMonth ? Number(fAnnivMonth) : null;
    if (
      fDeceased &&
      (dayN !== (f.death_anniv_lunar_day ?? null) ||
        monN !== (f.death_anniv_lunar_month ?? null))
    ) {
      if (
        (dayN !== null && (dayN < 1 || dayN > 30)) ||
        (monN !== null && (monN < 1 || monN > 12))
      ) {
        throw new Error(t`Ngày giỗ không hợp lệ`);
      }
      changes.death_anniv_lunar_day = dayN;
      changes.death_anniv_lunar_month = monN;
      original.death_anniv_lunar_day = f.death_anniv_lunar_day ?? null;
      original.death_anniv_lunar_month = f.death_anniv_lunar_month ?? null;
    }
    if (fBirthPlace.trim() !== (f.birth_place ?? "")) {
      changes.birth_place = fBirthPlace.trim() || null;
      original.birth_place = f.birth_place ?? null;
    }
    if (fDeceased && fBurialPlace.trim() !== (f.burial_place ?? "")) {
      changes.burial_place = fBurialPlace.trim() || null;
      original.burial_place = f.burial_place ?? null;
    }
    return { changes, original };
  }
  const photoPreview = useMemo(
    () => (photo ? URL.createObjectURL(photo) : null),
    [photo],
  );
  useEffect(
    () => () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    },
    [photoPreview],
  );

  const who = props.personName ? props.personName : t`người này`;

  const mutation = useMutation({
    mutationFn: async (): Promise<MemoryStatus> => {
      // Sửa thông tin = DỮ KIỆN → hàng đề xuất (contributions edit_person), luôn chờ admin xác nhận.
      if (kind === "info") {
        const { changes, original } = buildFactChanges();
        if (Object.keys(changes).length === 0)
          throw new Error(t`Bạn chưa sửa ô nào`);
        if (!source.trim())
          throw new Error(
            t`Cho biết bạn biết thông tin này từ đâu để người quản lý đối chiếu`,
          );
        const proposed_data = { changes, original };
        if (props.mode === "guest") {
          if (!name.trim()) throw new Error(t`Cho biết tên của bạn nhé`);
          if (!relation.trim())
            throw new Error(t`Cho biết bạn là gì của ${who}`);
          saveGuestProfile({ name: name.trim(), relation: relation.trim() });
          await submitGuestContribution({
            token: props.token,
            contribution_type: "edit_person",
            person_id: props.personId,
            proposed_data,
            submitter_name: name.trim(),
            submitter_relation: relation.trim(),
            submitter_note: t`Nguồn: ${source.trim()}`,
          });
        } else {
          await submitContribution(
            {
              clan_id: props.clanId,
              person_id: props.personId,
              contribution_type: "edit_person",
              proposed_data,
              submitter_relation: relation.trim() || null,
              submitter_note: t`Nguồn: ${source.trim()}`,
            },
            props.userId,
          );
        }
        return "pending";
      }
      const yearNum = year.trim() ? Number(year) : null;
      if (
        yearNum !== null &&
        (!Number.isInteger(yearNum) || yearNum < 1000 || yearNum > 2200)
      ) {
        throw new Error(t`Năm không hợp lệ`);
      }
      let blob: Blob | null = null;
      let ext = "";
      let mime: string | null = null;
      let externalUrl: string | null = null;
      if (kind === "photo" && mediaSource === "link") {
        externalUrl = normalizeHttps(linkUrl);
        if (!externalUrl)
          throw new Error(t`Link không hợp lệ (phải bắt đầu bằng https://)`);
      } else if (kind === "photo") {
        if (!photo) throw new Error(t`Bạn chưa chọn ảnh`);
        blob = await compressMemoryPhoto(photo);
        ext = "jpg";
        mime = "image/jpeg";
      } else if (!body.trim()) {
        throw new Error(t`Bạn chưa viết gì`);
      }

      if (props.mode === "guest") {
        if (!name.trim()) throw new Error(t`Cho biết tên của bạn nhé`);
        saveGuestProfile({ name: name.trim(), relation: relation.trim() });
        const res = await submitGuestMemory({
          token: props.token,
          kind,
          person_id: props.personId,
          body: body.trim() || undefined,
          author_name: name.trim(),
          author_relation: relation.trim() || undefined,
          year_approx: yearNum,
          place: place.trim() || undefined,
          source: source.trim() || undefined,
          allow_ai_reuse: allowAi,
          file: blob,
          file_name: blob ? `memory.${ext}` : undefined,
          external_url: externalUrl ?? undefined,
          question_id: props.questionId ?? null,
          website,
          elapsed_ms: performance.now() - openedAt.current,
        });
        return res.status;
      }

      let mediaPath: string | null = null;
      if (blob) {
        const up = await uploadMemoryMedia(
          props.clanId,
          props.userId,
          blob,
          ext,
        );
        mediaPath = up.path;
      }
      const res = await createMemory({
        clan_id: props.clanId,
        person_id: props.personId,
        kind,
        body: body.trim() || null,
        media_path: mediaPath,
        media_mime: mime,
        external_url: externalUrl,
        identify: kind === "photo" && identify,
        question_id: props.questionId ?? null,
        year_approx: yearNum,
        place,
        source,
        author_relation: relation,
        // Ảnh nhờ nhận diện phải hiện ở trang chia sẻ thì người nhận link mới khoanh mặt được.
        visibility:
          showOnShare || (kind === "photo" && identify) ? "share" : "clan",
        allow_ai_reuse: allowAi,
      });
      return res.status;
    },
    onSuccess: (status) => {
      track("community_memory_submit", {
        kind,
        guest: isGuest ? 1 : 0,
        status,
      });
      toast.success(
        kind === "info"
          ? t`Đã gửi đề xuất sửa thông tin, chờ người quản lý xác nhận. Cảm ơn bạn!`
          : status === "visible"
            ? t`Đã lưu đóng góp, cảm ơn bạn!`
            : t`Đã gửi, chờ người quản lý dòng họ duyệt. Cảm ơn bạn!`,
      );
      props.onDone(status);
    },
    onError: (e) =>
      toast.error(t`Chưa gửi được`, { description: (e as Error).message }),
  });

  const isInfo = chosen === "info";
  // Trả lời câu hỏi: form tối giản — chỉ một ô chữ. Người lớn tuổi bấm micro trên bàn phím điện thoại
  // để nói, máy tự chuyển thành chữ (không cần ghi âm trong app, không tốn ổ cứng server).
  const answerMode = answering;
  const canChoose = !props.only && !answerMode && !!props.personId && !!f;
  const footer = isInfo
    ? f
      ? t`Sửa ô cần sửa — người quản lý dòng họ sẽ đối chiếu rồi mới cập nhật.`
      : t`Chọn người cần sửa thông tin.`
    : answerMode
      ? undefined
      : isGuest
        ? t`Trên điện thoại: bấm 🎤 trên bàn phím để nói thành chữ. Thấy thông tin trong gia phả chưa đúng hoặc còn thiếu thì cứ viết vào đây.`
        : t`Trên điện thoại: bấm 🎤 trên bàn phím rồi nói, máy tự chuyển thành chữ. Ảnh dán link vẫn nằm ở Google Photos / Drive, nhớ để "ai có link đều xem được".`;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      {props.questionText && (
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">{t`Câu hỏi`}</p>
          <p className="mt-1 font-serif text-lg italic leading-snug">
            “{props.questionText}”
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t`Viết câu trả lời bên dưới. Trên điện thoại: bấm biểu tượng 🎤 trên bàn phím rồi nói, máy tự chuyển thành chữ.`}
          </p>
        </div>
      )}
      <FormSection footer={footer}>
        {props.leading}
        {canChoose && (
          <div role="radiogroup" aria-label={t`Cách góp`}>
            {([["memory", t`Câu chuyện và ảnh`], ["info", t`Đề xuất sửa`]] as const).map(([v, label]) => (
              <ChoiceRow key={v} type="radio" name="memory-mode" value={v} checked={chosen === v} onChange={() => setChosen(v)} label={label} />
            ))}
          </div>
        )}

        {isInfo && f && (
          <>
          <div>
            <TextField
              id="fact-name"
              label={t`Họ và tên`}
              placeholder={t`Họ tên đầy đủ, có dấu — vd: Nguyễn Văn Tư`}
              icon={<IconUser />}
              value={fName}
              maxLength={120}
              onChange={(e) => setFName(e.target.value)}
            />
          </div>
          <CheckRow icon={<IconGrave />}
              label={t`Đã mất`}
              checked={fDeceased}
              onChange={(e) => setFDeceased(e.target.checked)}
            />
          <>
            <div>
              <TextField
                id="fact-birth"
                label={t`Năm sinh`}
                icon={<IconCalendar />}
                inputMode="numeric"
                value={fBirthYear}
                placeholder="1920"
                onChange={(e) =>
                  setFBirthYear(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
              />
            </div>
            {fDeceased && (
              <div>
                <TextField
                  id="fact-death"
                  label={t`Năm mất`}
                  icon={<IconCalendar />}
                  inputMode="numeric"
                  value={fDeathYear}
                  placeholder="1990"
                  onChange={(e) =>
                    setFDeathYear(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                />
              </div>
            )}
          </>
          {fDeceased && (
            <>
              <div>
                <TextField
                  id="fact-anniv-day"
                  label={t`Ngày giỗ (âm lịch)`}
                  icon={<IconCalendar />}
                  inputMode="numeric"
                  value={fAnnivDay}
                  placeholder={t`vd: 15`}
                  onChange={(e) =>
                    setFAnnivDay(e.target.value.replace(/\D/g, "").slice(0, 2))
                  }
                />
              </div>
              <div>
                <TextField
                  id="fact-anniv-month"
                  label={t`Tháng (âm lịch)`}
                  icon={<IconCalendar />}
                  inputMode="numeric"
                  value={fAnnivMonth}
                  placeholder={t`vd: 7`}
                  onChange={(e) =>
                    setFAnnivMonth(
                      e.target.value.replace(/\D/g, "").slice(0, 2),
                    )
                  }
                />
              </div>
            </>
          )}
          <div>
            <TextField
              id="fact-birthplace"
              label={t`Quê quán / nơi sinh`}
              placeholder={t`Làng / xã, huyện, tỉnh — vd: Hoằng Hoá, Thanh Hoá`}
              icon={<IconMapPin />}
              value={fBirthPlace}
              maxLength={200}
              onChange={(e) => setFBirthPlace(e.target.value)}
            />
          </div>
          {fDeceased && (
            <div>
              <TextField
                id="fact-burial"
                label={t`Nơi an táng`}
                placeholder={t`Nghĩa trang, xã, tỉnh — vd: nghĩa trang làng Đông Sơn`}
                icon={<IconMapPin />}
                value={fBurialPlace}
                maxLength={200}
                onChange={(e) => setFBurialPlace(e.target.value)}
              />
            </div>
          )}
          </>
        )}

        {!isInfo && (
          <TextAreaField id="memory-body" label={answerMode ? t`Câu trả lời` : t`Bạn nhớ gì về ${who}?`} icon={<IconBook />}>
            <Textarea
              id="memory-body"
              rows={answerMode ? 8 : 5}
              value={body}
              maxLength={isGuest ? 5000 : 20000}
              onChange={(e) => setBody(e.target.value)}
              placeholder={answerMode
                ? t`Bấm 🎤 trên bàn phím điện thoại để nói, hoặc gõ câu trả lời…`
                : t`Một kỷ niệm, món ăn hay nấu, câu hay dặn… hoặc vài lời về tấm ảnh`}
            />
          </TextAreaField>
        )}

        {!isInfo && !answerMode && (
          <>
            {mediaSource === "link" ? (
              <TextField
                id="memory-link"
                label={t`Link ảnh (không bắt buộc)`}
                type="url"
                inputMode="url"
                icon={<IconLink />}
                value={linkUrl}
                maxLength={1000}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder={t`https://photos.google.com/… hoặc link Google Drive`}
              />
            ) : (
              <TextField
                id="memory-photo"
                label={t`Ảnh (không bắt buộc)`}
                type="file"
                accept="image/*"
                icon={<IconCamera />}
                onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
              />
            )}
            <ActionRow
              icon={mediaSource === "link" ? <IconCamera /> : <IconLink />}
              label={mediaSource === "link" ? t`Tải ảnh lên thay vì dán link` : t`Dán link ảnh, không tốn dung lượng`}
              onClick={() => {
                setPhoto(null);
                setLinkUrl("");
                setMediaSource(mediaSource === "link" ? "file" : "link");
              }}
            />
            {mediaSource === "file" && photoPreview && (
              <div className="px-4 py-2">
                <img src={photoPreview} alt={t`Ảnh đã chọn`} className="max-h-56 rounded-lg border object-contain" />
              </div>
            )}
            {/* Ảnh tập thể chưa rõ ai: nhờ cả nhà khoanh mặt, ghi tên (P2). Chỉ thành viên, chỉ ảnh tải lên. */}
            {PHOTO_IDENTIFY_ENABLED && mediaSource === "file" && photo && !isGuest && (
              <CheckRow icon={<IconUsers />}
                label={t`Nhờ cả nhà nhận diện người trong ảnh (ai cũng khoanh mặt, ghi tên được; người quản lý xác nhận)`}
                checked={identify}
                onChange={(e) => setIdentify(e.target.checked)}
              />
            )}
            <TextField
              id="memory-year"
              label={t`Khoảng năm (nếu nhớ)`}
              icon={<IconCalendar />}
              inputMode="numeric"
              value={year}
              onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="1975"
            />
            <TextField
              id="memory-place"
              label={t`Ở đâu (nếu nhớ)`}
              icon={<IconMapPin />}
              value={place}
              maxLength={200}
              onChange={(e) => setPlace(e.target.value)}
              placeholder={t`Làng, xã, thành phố…`}
            />
          </>
        )}

        {!answerMode && (!isInfo || f) && (
          <TextField
            id="memory-source"
            label={isInfo ? t`Bạn biết thông tin này từ đâu? (bắt buộc)` : t`Bạn biết chuyện này từ đâu?`}
            icon={<IconUsers />}
            value={source}
            maxLength={200}
            onChange={(e) => setSource(e.target.value)}
            placeholder={isInfo ? t`Giấy khai sinh · bia mộ · gia phả cũ · nghe bố mẹ kể…` : t`Chính tôi nhớ · nghe bố mẹ kể · giấy tờ…`}
          />
        )}

        {isGuest && (
          <>
            <TextField
              id="memory-name"
              label={t`Tên của bạn`}
              icon={<IconUser />}
              value={name}
              maxLength={80}
              required
              onChange={(e) => setName(e.target.value)}
              placeholder={t`Ví dụ: Nguyễn Minh`}
            />
            <TextField
              id="memory-relation"
              label={t`Bạn là gì của ${who}?`}
              icon={<IconUsers />}
              value={relation}
              maxLength={120}
              onChange={(e) => setRelation(e.target.value)}
              placeholder={t`Cháu nội, con dâu, hàng xóm…`}
            />
          </>
        )}

        {!isInfo && !answerMode && (
          <>
            {!isGuest && (
              <CheckRow icon={<IconGlobe />}
                label={t`Cho hiện ở trang chia sẻ (người ngoài có link cũng đọc được — chỉ áp dụng với người đã mất)`}
                checked={showOnShare}
                onChange={(e) => setShowOnShare(e.target.checked)}
              />
            )}
            <CheckRow icon={<IconBook />}
              label={t`Cho phép dùng đóng góp này khi soạn tiểu sử / video kỷ niệm của dòng họ`}
              checked={allowAi}
              onChange={(e) => setAllowAi(e.target.checked)}
            />
          </>
        )}
      </FormSection>

      {/* Bẫy bot: người thật không thấy, không điền. */}
      <div
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 overflow-hidden"
      >
        <label>
          Website
          <input
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </label>
      </div>

      {!isInfo && !answerMode && (
        <div className="space-y-2 text-sm">
          {!isGuest && (
            <CheckRow icon={<IconGlobe />}
                label={t`Cho hiện ở trang chia sẻ (người ngoài có link cũng đọc được — chỉ áp dụng với người đã mất)`}
                checked={showOnShare}
                onChange={(e) => setShowOnShare(e.target.checked)}
              />
          )}
          <CheckRow icon={<IconBook />}
              label={t`Cho phép dùng đóng góp này khi soạn tiểu sử / video kỷ niệm của dòng họ`}
              checked={allowAi}
              onChange={(e) => setAllowAi(e.target.checked)}
            />
        </div>
      )}

      {isGuest && !answerMode && (
        <Alert>
          <AlertDescription>
            {t`Không cần đăng ký. Người quản lý dòng họ sẽ xem trước khi đăng; tên bạn được ghi là người đóng góp.`}
          </AlertDescription>
        </Alert>
      )}

      {isGuest && <CaptchaNotice />}
      <FormActions>
        {props.onCancel && (
          <Button type="button" variant="outline" onClick={props.onCancel}>
            <IconX className="mr-1.5 h-4 w-4" />
            {t`Huỷ`}
          </Button>
        )}
        <Button type="submit" disabled={mutation.isPending || (isInfo && !f)}>
          <IconCheck className="mr-1.5 h-4 w-4" />
          {mutation.isPending
            ? t`Đang gửi…`
            : answerMode
              ? t`Gửi câu trả lời`
              : t`Gửi đóng góp`}
        </Button>
      </FormActions>
    </form>
  );
}
