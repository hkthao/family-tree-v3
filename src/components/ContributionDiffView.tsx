import type {
  AddPersonPayload,
  ContributionRow,
  EditPersonChanges,
  EditPersonPayload,
} from "@/lib/queries/contributions";
import { formatDateOnly } from "@/lib/formatDate";
import type { PersonDetail } from "@/lib/queries/persons";

import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
interface Props {
  contribution: ContributionRow;
  /** Current state of the target person (when contribution is on an
   *  existing person). Drives the "Hiện tại" column of the diff. */
  currentPerson?: PersonDetail | null;
}

/**
 * Side-by-side diff render for a pending contribution. Shape depends
 * on contribution_type:
 *   - edit_person: list each changed field with old vs new
 *   - add_note: show current bio + appended note
 *   - add_person: render the proposed person card + relation hint
 *
 * Pure presentational — caller owns the approve/reject mutations.
 */
export function ContributionDiffView({ contribution, currentPerson }: Props) {
  if (contribution.contribution_type === "edit_person") {
    return (
      <EditPersonDiff
        payload={contribution.proposed_data as EditPersonPayload}
        currentPerson={currentPerson}
      />
    );
  }
  if (contribution.contribution_type === "add_note") {
    return (
      <AddNoteDiff
        note={
          (contribution.proposed_data as { note_addition: string })
            .note_addition
        }
        currentBio={currentPerson?.bio ?? null}
      />
    );
  }
  return (
    <AddPersonDiff payload={contribution.proposed_data as AddPersonPayload} />
  );
}

// ─── edit_person ─────────────────────────────────────────────────

const EDIT_LABELS: Record<keyof EditPersonChanges, string> = lazyMessages({
  full_name: msg`Họ và tên`,
  courtesy_name: msg`Tên tự`,
  posthumous_name: msg`Tên thuỵ`,
  nickname: msg`Tên húy`,
  gender: msg`Giới tính`,
  is_living: msg`Còn sống`,
  birth_date: msg`Ngày sinh`,
  birth_date_precision: msg`Độ chính xác ngày sinh`,
  death_date: msg`Ngày mất`,
  death_date_precision: msg`Độ chính xác ngày mất`,
  birth_lunar_year: msg`Năm sinh (âm)`,
  birth_lunar_month: msg`Tháng sinh (âm)`,
  birth_lunar_day: msg`Ngày sinh (âm)`,
  death_lunar_year: msg`Năm mất (âm)`,
  death_lunar_month: msg`Tháng mất (âm)`,
  death_lunar_day: msg`Ngày mất (âm)`,
  death_anniv_lunar_month: msg`Tháng giỗ`,
  death_anniv_lunar_day: msg`Ngày giỗ`,
  birth_place: msg`Nơi sinh`,
  burial_place: msg`Nơi an táng`,
  bio: msg`Tiểu sử`,
}) as Record<keyof EditPersonChanges, string>;

/** Mỗi trường đổi một khối: nhãn, giá trị cũ gạch ngang, giá trị đề xuất bên dưới (bản vẽ DxChiTiet). */
function EditPersonDiff({
  payload,
  currentPerson,
}: {
  payload: EditPersonPayload;
  currentPerson?: PersonDetail | null;
}) {
  const changes = payload?.changes ?? {};
  const keys = Object.keys(changes) as (keyof EditPersonChanges)[];
  if (keys.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t`Không có thay đổi nào trong đề xuất này.`}
      </p>
    );
  }
  return (
    <ul className="divide-y">
      {keys.map((k) => (
        <li key={k} className="space-y-0.5 py-2.5 first:pt-0 last:pb-0">
          <p className="text-sm text-muted-foreground">{EDIT_LABELS[k] ?? k}</p>
          <s className="block whitespace-pre-wrap break-words text-muted-foreground">
            <span className="sr-only">{t`Hiện tại`}: </span>
            {formatVal(currentPerson?.[k as keyof PersonDetail] ?? null) || t`(trống)`}
          </s>
          <p className="whitespace-pre-wrap break-words font-bold text-emerald-700 dark:text-emerald-400">
            <span className="sr-only">{t`Đề xuất`}: </span>
            {formatVal(changes[k] ?? null) || t`(trống)`}
          </p>
        </li>
      ))}
    </ul>
  );
}

function formatVal(v: unknown): string {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return formatDateOnly(v) ?? v;
  if (typeof v === "boolean") return v ? t`Có` : t`Không`;
  return String(v);
}

// ─── add_note ────────────────────────────────────────────────────
//
// Show the resulting bio in one block with the new portion visibly
// inserted at the end — left-border + tint highlight. Easier to scan
// than two separate boxes because admins read top-to-bottom and see
// exactly what the bio will look like post-approval.

function AddNoteDiff({
  note,
  currentBio,
}: {
  note: string;
  currentBio: string | null;
}) {
  return (
    <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
      <div className="px-3 py-1.5 bg-muted/40 text-xs text-muted-foreground border-b">
        {t`Tiểu sử sau khi duyệt`}
      </div>
      <div className="p-3 space-y-3">
        {currentBio ? (
          <p className="text-sm whitespace-pre-wrap text-muted-foreground">
            {currentBio}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground italic">
            {t`(tiểu sử hiện tại đang trống)`}
          </p>
        )}
        <div className="border-l-4 border-primary bg-primary/10 pl-3 py-2 rounded-r">
          <p className="text-xs uppercase tracking-wider text-primary mb-0.5">
            {t`+ Thêm mới`}
          </p>
          <p className="text-sm whitespace-pre-wrap">{note}</p>
        </div>
      </div>
    </div>
  );
}

// ─── add_person ──────────────────────────────────────────────────

function AddPersonDiff({ payload }: { payload: AddPersonPayload }) {
  const relation = payload.relation
    ? payload.relation.as === "spouse"
      ? t`Vợ / chồng`
      : t`Con`
    : null;
  return (
    <div className="rounded-md border border-primary/40 bg-primary/5 p-4 space-y-2 text-sm">
      <p className="text-xs text-primary font-medium">{t`Người mới đề xuất`}</p>
      <Row label={t`Họ và tên`} value={payload.full_name} />
      <Row
        label={t`Giới tính`}
        value={payload.gender === "M" ? t`Nam` : t`Nữ`}
      />
      <Row
        label={t`Tình trạng`}
        value={payload.is_living === false ? t`Đã mất` : t`Còn sống`}
      />
      {payload.birth_date && (
        <Row
          label={t`Ngày sinh`}
          value={formatDateOnly(payload.birth_date) ?? payload.birth_date}
        />
      )}
      {payload.death_date && (
        <Row
          label={t`Ngày mất`}
          value={formatDateOnly(payload.death_date) ?? payload.death_date}
        />
      )}
      {payload.birth_place && (
        <Row label={t`Nơi sinh`} value={payload.birth_place} />
      )}
      {payload.burial_place && (
        <Row label={t`Nơi an táng`} value={payload.burial_place} />
      )}
      {payload.bio && <Row label={t`Ghi chú`} value={payload.bio} />}
      {relation && (
        <Row label={t`Quan hệ`} value={t`${relation} của người đang xem`} />
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-2 items-start">
      <span className="text-muted-foreground">{label}</span>
      <span className="break-words font-medium">{value}</span>
    </div>
  );
}
