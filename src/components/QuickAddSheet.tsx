import { ActionRows } from "@/components/ActionRows";
import { CollapsibleCard } from "@/components/CollapsibleCard";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { OptionSelect } from "@/components/ui/select";
import { useEffect, useRef, useState } from "react";

import { BirthOrderPicker } from "@/components/BirthOrderPicker";
import { CalendarDateInput } from "@/components/CalendarDateInput";
import { GenderRadioGroup } from "@/components/GenderRadioGroup";
import {
  IconCheck,
  IconArrowLeft,
  IconUser,
  IconUsers,
  IconUserPlus,
  IconLink,
  IconX,
  IconGrave,
} from "@/components/icons";
import { RelationSheet } from "@/components/RelationSheet";
import { StateCard } from "@/components/StateCard";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { CheckRow } from "@/components/form/CheckRow";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { PanelActionBar } from "@/components/ui/form-actions";
import { RichSelect } from "@/components/ui/rich-select";
import { useAuth } from "@/hooks/useAuth";
import { invalidateClanData } from "@/lib/cache";
import {
  addChildToFamily,
  findOrCreateFamily,
  getPersonRelationships,
} from "@/lib/queries/families";
import { queryKeys } from "@/lib/queries/keys";
import { createPerson, getPerson, updatePerson } from "@/lib/queries/persons";
import { inferGenderFromName } from "@/lib/nameGender";
import {
  buildDeathAnniversary,
  buildPersonDateColumns,
  EMPTY_CALENDAR_DATE,
  EMPTY_LUNAR_CALENDAR_DATE,
  type CalendarDateValue,
} from "@/lib/personDates";

import { t } from "@lingui/core/macro";
type Relation = "child" | "spouse" | "parent";

/**
 * Dựng đầy đủ các cột ngày sinh/mất (dương + âm + giỗ) từ form state —
 * giống màn Thêm/Sửa người. Trải vào addChildToFamily / createPerson.
 */
function birthDeathPayload(
  birth: CalendarDateValue,
  death: CalendarDateValue,
  isLiving: boolean,
) {
  const b = buildPersonDateColumns(birth);
  const d = buildPersonDateColumns(death);
  const anniv = buildDeathAnniversary(death);
  return {
    birth_date: b.solar_date,
    birth_date_precision: b.solar_precision,
    birth_lunar_year: b.lunar_year,
    birth_lunar_month: b.lunar_month,
    birth_lunar_day: b.lunar_day,
    birth_lunar_is_leap: b.lunar_is_leap,
    is_living: isLiving,
    death_date: d.solar_date,
    death_date_precision: d.solar_precision,
    death_lunar_year: d.lunar_year,
    death_lunar_month: d.lunar_month,
    death_lunar_day: d.lunar_day,
    death_lunar_is_leap: d.lunar_is_leap,
    death_anniv_lunar_month: anniv.death_anniv_lunar_month,
    death_anniv_lunar_day: anniv.death_anniv_lunar_day,
    death_anniv_lunar_is_leap: anniv.death_anniv_lunar_is_leap,
  };
}

/**
 * Ô ngày sinh + "Đã mất" + ngày mất đầy đủ (âm/dương) — giống màn
 * Thêm/Sửa người. Dùng cho form thêm nhanh 1 người.
 */
function DateFields({
  idPrefix,
  birth,
  death,
  isLiving,
  onBirth,
  onDeath,
  onLiving,
}: {
  idPrefix: string;
  birth: CalendarDateValue;
  death: CalendarDateValue;
  isLiving: boolean;
  onBirth: (v: CalendarDateValue) => void;
  onDeath: (v: CalendarDateValue) => void;
  onLiving: (v: boolean) => void;
}) {
  return (
    <>
      <CalendarDateInput
        label={t`Ngày sinh (tuỳ chọn)`}
        idPrefix={`${idPrefix}-birth`}
        helperText={t`Chỉ nhớ năm cũng được — bỏ trống ngày, tháng.`}
        allowLunar={false}
        value={birth}
        onChange={onBirth}
      />
      <FormSection>
        <CheckRow
          label={t`Đã mất`}
          icon={<IconGrave />}
          checked={!isLiving}
          onChange={(e) => {
            const deceased = e.target.checked;
            onLiving(!deceased);
            if (!deceased) onDeath(EMPTY_LUNAR_CALENDAR_DATE);
          }}
        />
      </FormSection>
      {!isLiving && (
        <CalendarDateInput
          label={t`Ngày mất (nếu đã mất)`}
          idPrefix={`${idPrefix}-death`}
          value={death}
          onChange={(next) => {
            onDeath(next);
            if (next.parts.year || next.parts.month || next.parts.day)
              onLiving(false);
          }}
          helperText={t`Ưu tiên ghi ngày âm. Chỉ cần ngày giỗ (tháng/ngày), bỏ trống năm cũng được.`}
        />
      )}
    </>
  );
}

interface QuickAddSheetProps {
  open: boolean;
  onClose: () => void;
  clanId: string;
  personId: string;
  /**
   * Skip the relation picker and jump straight into a specific mini-
   * form. Used by /todo when we already know which gap is being
   * fixed (e.g. clicking a `missing_parents` row pre-selects
   * "parent"). When set, the "Đổi quan hệ" back link is hidden so
   * the user can't drift away from the fix.
   */
  defaultRelation?: Relation;
  embedded?: boolean;
}

/**
 * Quick-add popup on the tree: pick a relation, type a name (+ 1-2
 * essentials), save. The full forms at /add-child etc. are still
 * available for ngày sinh / gắn người đã có — reached via the Edit
 * icon → PersonDetail.
 */
export function QuickAddSheet({
  open,
  onClose,
  clanId,
  personId,
  defaultRelation,
  embedded = false,
}: QuickAddSheetProps) {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const [relation, setRelation] = useState<Relation | null>(
    defaultRelation ?? null,
  );

  useEffect(() => {
    if (open) setRelation(defaultRelation ?? null);
  }, [open, defaultRelation]);

  const { data: focal } = useQuery({
    queryKey: queryKeys.person(personId, userId),
    queryFn: () => getPerson(personId),
    enabled: open && !!personId,
  });

  const titleByRelation: Record<Relation, string> = {
    child: t`Thêm con`,
    spouse: t`Thêm vợ/chồng`,
    parent: t`Thêm cha/mẹ`,
  };
  const title = relation ? titleByRelation[relation] : t`Thêm người`;
  const subtitle = focal?.full_name;

  const content = (
    <>
      {relation === null && <RelationPicker onPick={setRelation} />}
      {relation === "child" && (
        <QuickAddChild
          clanId={clanId}
          personId={personId}
          onBack={defaultRelation ? null : () => setRelation(null)}
          onDone={onClose}
        />
      )}
      {relation === "spouse" && (
        <QuickAddSpouse
          clanId={clanId}
          personId={personId}
          onBack={defaultRelation ? null : () => setRelation(null)}
          onDone={onClose}
        />
      )}
      {relation === "parent" && (
        <QuickAddParent
          clanId={clanId}
          personId={personId}
          onBack={defaultRelation ? null : () => setRelation(null)}
          onDone={onClose}
        />
      )}
    </>
  );

  if (embedded) {
    return (
      <div className="space-y-3">
        <h3 className="font-medium">{relation ? title : t`Thêm người thân`}</h3>
        {focal && (
          <p className="text-sm text-muted-foreground">{focal.full_name}</p>
        )}
        {content}
      </div>
    );
  }

  return (
    <RelationSheet
      open={open}
      title={title}
      subtitle={subtitle}
      onClose={onClose}
    >
      {content}
    </RelationSheet>
  );
}

// ─── Name-prefix heuristic ────────────────────────────────────────
//
// In Vietnamese clans, a generation typically shares a surname (họ)
// and often a middle "đệm" word too — boys "Văn", girls "Thị", or a
// generational character from family poetry. We pre-fill the input
// with the longest word-prefix shared by existing same-gender
// siblings; fall back to all-siblings prefix; fall back to focal's
// surname. The user types only the personal name. Always drops the
// last word — that's the given (personal) name and must not be
// auto-completed.

function commonWordPrefix(names: string[]): string[] {
  const words = names
    .map((n) => n.trim().split(/\s+/).filter(Boolean))
    .filter((ws) => ws.length > 0);
  if (words.length === 0) return [];
  const shortest = Math.min(...words.map((w) => w.length));
  const cap = Math.max(0, shortest - 1);
  const out: string[] = [];
  for (let i = 0; i < cap; i++) {
    const head = words[0][i];
    if (words.every((ws) => ws[i] === head)) out.push(head);
    else break;
  }
  return out;
}

function deriveNamePrefix(
  focal: { full_name: string } | null | undefined,
  children: { full_name: string; gender: "M" | "F" }[],
  gender: "M" | "F",
): string {
  if (!focal) return "";
  const sameGender = children.filter((c) => c.gender === gender);
  let prefix = commonWordPrefix(sameGender.map((c) => c.full_name));
  if (prefix.length === 0 && children.length > 0) {
    prefix = commonWordPrefix(children.map((c) => c.full_name));
  }
  if (prefix.length === 0) {
    const w = focal.full_name.trim().split(/\s+/).filter(Boolean);
    if (w.length > 0) prefix = [w[0]];
  }
  return prefix.length > 0 ? prefix.join(" ") + " " : "";
}

function focusAtEnd(el: HTMLInputElement | null) {
  if (!el) return;
  el.focus();
  const len = el.value.length;
  try {
    el.setSelectionRange(len, len);
  } catch {
    /* not all input types support setSelectionRange */
  }
}

// ─── Phase A: relation picker ─────────────────────────────────────

function RelationPicker({ onPick }: { onPick: (r: Relation) => void }) {
  return (
    <div className="pb-6">
      <CollapsibleCard
        title={t`Chọn quan hệ`}
        description=""
        contentClassName="p-0 sm:p-0"
      >
        <ActionRows
          rows={[
            {
              key: "child",
              icon: <IconUser />,
              title: t`Con`,
              desc: t`Thêm một hoặc nhiều con`,
              onSelect: () => onPick("child"),
            },
            {
              key: "spouse",
              icon: <IconLink />,
              title: t`Vợ / chồng`,
              desc: t`Gắn bạn đời cho người này`,
              onSelect: () => onPick("spouse"),
            },
            {
              key: "parent",
              icon: <IconUsers />,
              title: t`Cha / mẹ`,
              desc: t`Thêm đời trên`,
              onSelect: () => onPick("parent"),
            },
          ]}
        />
      </CollapsibleCard>
    </div>
  );
}

// ─── Shared mini-bits ─────────────────────────────────────────────

function BackToPickerButton({ onBack }: { onBack: () => void }) {
  return (
    <div className="flex justify-start">
      <Button
        type="button"
        variant="outline"
        className="rounded-full"
        onClick={onBack}
      >
        <IconArrowLeft className="mr-1.5 h-4 w-4" />
        {t`Đổi quan hệ`}
      </Button>
    </div>
  );
}

/** Ô tên trong thẻ, dùng chung cho thêm con, vợ/chồng, cha/mẹ. */
function QuickNameField({
  id,
  label,
  value,
  onChange,
  inputRef,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputRef: React.MutableRefObject<HTMLInputElement | null>;
}) {
  return (
    <FormSection>
      <TextField
        id={id}
        label={label}
        icon={<IconUser />}
        inputRef={inputRef}
        required
        autoFocus
        maxLength={200}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t`Nhập họ tên`}
      />
    </FormSection>
  );
}

/**
 * Hàng nút cuối của ba form thêm nhanh, theo thứ tự Hủy → Lưu & thêm → Lưu. Cả hai nút lưu đều là nút gửi form
 * (để ngăn kéo đang đóng chặn được); nút gửi đứng trước là nút phím Enter chọn: "Lưu & thêm người nữa".
 */
function QuickAddActions({
  disabled,
  onCancel,
}: {
  disabled: boolean;
  onCancel: () => void;
}) {
  return (
    <PanelActionBar>
      <Button type="button" variant="outline" onClick={onCancel}>
        <IconX className="mr-1.5 h-4 w-4" />
        {t`Hủy`}
      </Button>
      {/* Điện thoại: chiếm riêng dòng trên; máy tính: đứng giữa Hủy và Lưu. */}
      <Button
        type="submit"
        variant="outline"
        className="max-sm:-order-1 max-sm:!basis-full"
        disabled={disabled}
      >
        <IconUserPlus className="mr-1.5 h-4 w-4" />
        {t`Lưu & thêm người nữa`}
      </Button>
      <Button type="submit" data-close disabled={disabled}>
        <IconCheck className="mr-1.5 h-4 w-4" />
        {t`Lưu`}
      </Button>
    </PanelActionBar>
  );
}

/** Người dùng bấm nút "Lưu" (lưu xong thì đóng) chứ không phải "Lưu & thêm người nữa". */
function closesAfterSave(e: React.FormEvent) {
  const submitter = (e.nativeEvent as SubmitEvent).submitter;
  return submitter?.hasAttribute("data-close") ?? false;
}

// ─── Phase B1: Quick add child ────────────────────

const SOLO_VALUE = "__solo__";

function QuickAddChild({
  clanId,
  personId,
  onBack,
  onDone,
}: {
  clanId: string;
  personId: string;
  onBack: (() => void) | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? "";

  const { data: focal } = useQuery({
    queryKey: queryKeys.person(personId, userId),
    queryFn: () => getPerson(personId),
    enabled: !!personId,
  });
  const { data: rels } = useQuery({
    queryKey: queryKeys.personRelationships(personId, userId),
    queryFn: () => getPersonRelationships(personId),
    enabled: !!personId,
  });

  const existingCount = rels?.children.length ?? 0;
  const spouses = rels?.spouses ?? [];
  const children = rels?.children ?? [];

  const [otherParent, setOtherParent] = useState<string>(SOLO_VALUE);
  const [otherParentTouched, setOtherParentTouched] = useState(false);
  useEffect(() => {
    if (otherParentTouched) return;
    if (spouses.length >= 1 && otherParent === SOLO_VALUE) {
      setOtherParent(spouses[0].id);
    }
  }, [spouses, otherParent, otherParentTouched]);

  const [name, setName] = useState("");
  const [gender, setGender] = useState<"M" | "F">("M");
  // Once the user manually picks a gender we stop auto-flipping from
  // name inference — they've made an explicit choice we shouldn't
  // second-guess on every keystroke.
  const [genderTouched, setGenderTouched] = useState(false);
  const [birthOrder, setBirthOrder] = useState<string>("");
  const [birth, setBirth] = useState<CalendarDateValue>(EMPTY_CALENDAR_DATE);
  const [death, setDeath] = useState<CalendarDateValue>(
    EMPTY_LUNAR_CALENDAR_DATE,
  );
  const [isLiving, setIsLiving] = useState(true);
  const nameRef = useRef<HTMLInputElement>(null);

  function onSingleNameChange(v: string) {
    setName(v);
    if (!genderTouched) {
      const inferred = inferGenderFromName(v);
      if (inferred) setGender(inferred);
    }
  }

  useEffect(() => {
    if (birthOrder === "" && rels) {
      setBirthOrder(String(existingCount + 1));
    }
  }, [rels, existingCount, birthOrder]);

  // One-shot prefill of the name with the derived prefix
  // (họ + đệm). Subsequent name edits are the user's; we re-set the
  // prefix only after a successful save (where we intentionally
  // clear).
  const nameInitRef = useRef(false);
  useEffect(() => {
    if (nameInitRef.current) return;
    if (!focal || !rels) return;
    const p = deriveNamePrefix(focal, children, gender);
    if (p) {
      setName(p);
      setTimeout(() => focusAtEnd(nameRef.current), 0);
    }
    nameInitRef.current = true;
    // gender is intentionally excluded — first-load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focal, rels]);

  function resolveFamilyInputs() {
    if (!focal) throw new Error(t`Thiếu thông tin`);
    let partnerB: { id: string; gender: "M" | "F" } | null = null;
    if (otherParent !== SOLO_VALUE) {
      const sp = spouses.find((s) => s.id === otherParent);
      if (sp) partnerB = { id: sp.id, gender: sp.gender };
    }
    return {
      clanId,
      partnerA: { id: focal.id, gender: focal.gender },
      partnerB,
    };
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const family = await findOrCreateFamily(resolveFamilyInputs());
      return addChildToFamily({
        clanId,
        family_id: family.id,
        full_name: name.trim(),
        gender,
        birth_order: birthOrder.trim()
          ? Math.max(1, Math.floor(Number(birthOrder)))
          : null,
        ...birthDeathPayload(birth, death, isLiving),
      });
    },
    onSuccess: async () => {
      await invalidateClanData(queryClient, clanId);
      toast.success(t`Đã thêm con`, { description: name.trim() });
      // Reset to the prefix so the user can type the next given name
      // immediately — the genealogy use-case is a row of siblings
      // sharing họ + đệm.
      const next = deriveNamePrefix(focal, children, gender);
      setName(next);
      setBirth(EMPTY_CALENDAR_DATE);
      setDeath(EMPTY_LUNAR_CALENDAR_DATE);
      setIsLiving(true);
      setBirthOrder((prev) => {
        const n = Math.max(1, Math.floor(Number(prev || existingCount + 1)));
        return String(n + 1);
      });
      setTimeout(() => focusAtEnd(nameRef.current), 0);
    },
    onError: (e) =>
      toast.error(t`Không thêm được`, { description: (e as Error).message }),
  });

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || mutation.isPending) return;
    mutation.mutate(
      undefined,
      closesAfterSave(e) ? { onSuccess: onDone } : undefined,
    );
  }

  const otherParentNote = (() => {
    if (spouses.length === 0) return null;
    if (otherParent === SOLO_VALUE) return t`Đơn thân`;
    const sp = spouses.find((s) => s.id === otherParent);
    return sp ? t`Với ${sp.full_name}` : null;
  })();

  return (
    <div className="icon-column space-y-5">
      {onBack && <BackToPickerButton onBack={onBack} />}

      {spouses.length >= 2 && (
        <FormSection>
          <RichSelect
            variant="row"
            id="other_parent"
            label={t`Cùng với`}
            ariaLabel={t`Cùng với`}
            icon={<IconLink />}
            value={otherParent}
            onChange={(v) => {
              setOtherParent(v);
              setOtherParentTouched(true);
            }}
            options={[
              { value: SOLO_VALUE, label: t`Đơn thân` },
              ...spouses.map((s) => ({ value: s.id, label: s.full_name })),
            ]}
          />
        </FormSection>
      )}
      {spouses.length === 1 && otherParentNote && (
        <p className="text-xs text-muted-foreground">{otherParentNote}</p>
      )}

      <form onSubmit={onSubmit} className="icon-column space-y-4">
        <QuickNameField
          id="quick_name"
          label={t`Tên con`}
          inputRef={nameRef}
          value={name}
          onChange={onSingleNameChange}
        />

        <GenderRadioGroup
          value={gender}
          onChange={(g) => {
            setGender(g);
            setGenderTouched(true);
          }}
        />

        <BirthOrderPicker
          value={birthOrder}
          onChange={setBirthOrder}
          inputId="quick_birth_order"
          helper={null}
        />

        <DateFields
          idPrefix="qa-child"
          birth={birth}
          death={death}
          isLiving={isLiving}
          onBirth={setBirth}
          onDeath={setDeath}
          onLiving={setIsLiving}
        />

        <QuickAddActions
          disabled={mutation.isPending || !name.trim()}
          onCancel={onDone}
        />
      </form>
    </div>
  );
}

// ─── Phase B2: Quick add spouse ───────────────────────────────────

function QuickAddSpouse({
  clanId,
  personId,
  onBack,
  onDone,
}: {
  clanId: string;
  personId: string;
  onBack: (() => void) | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? "";

  const { data: focal } = useQuery({
    queryKey: queryKeys.person(personId, userId),
    queryFn: () => getPerson(personId),
    enabled: !!personId,
  });

  const defaultGender: "M" | "F" = focal?.gender === "M" ? "F" : "M";
  const [name, setName] = useState("");
  const [gender, setGender] = useState<"M" | "F">(defaultGender);
  const [genderTouched, setGenderTouched] = useState(false);
  const [birth, setBirth] = useState<CalendarDateValue>(EMPTY_CALENDAR_DATE);
  const [death, setDeath] = useState<CalendarDateValue>(
    EMPTY_LUNAR_CALENDAR_DATE,
  );
  const [isLiving, setIsLiving] = useState(true);
  const nameRef = useRef<HTMLInputElement>(null);

  if (focal && !genderTouched && gender !== defaultGender) {
    setGender(defaultGender);
  }

  const mutation = useMutation({
    mutationFn: async () => {
      if (!focal) throw new Error(t`Thiếu thông tin`);
      const spouse = await createPerson({
        clan_id: clanId,
        full_name: name.trim(),
        gender,
        ...birthDeathPayload(birth, death, isLiving),
      });
      await findOrCreateFamily({
        clanId,
        partnerA: { id: focal.id, gender: focal.gender },
        partnerB: { id: spouse.id, gender },
      });
      return spouse;
    },
    onSuccess: async () => {
      await invalidateClanData(queryClient, clanId);
      toast.success(t`Đã thêm vợ/chồng`, { description: name.trim() });
      setName("");
      setBirth(EMPTY_CALENDAR_DATE);
      setDeath(EMPTY_LUNAR_CALENDAR_DATE);
      setIsLiving(true);
      nameRef.current?.focus();
    },
    onError: (e) =>
      toast.error(t`Không thêm được`, { description: (e as Error).message }),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || mutation.isPending) return;
        mutation.mutate(
          undefined,
          closesAfterSave(e) ? { onSuccess: onDone } : undefined,
        );
      }}
      className="icon-column space-y-5"
    >
      {onBack && <BackToPickerButton onBack={onBack} />}

      <QuickNameField
        id="quick_spouse_name"
        label={t`Tên vợ / chồng`}
        inputRef={nameRef}
        value={name}
        onChange={setName}
      />

      <GenderRadioGroup
        value={gender}
        onChange={(g) => {
          setGender(g);
          setGenderTouched(true);
        }}
      />

      <DateFields
        idPrefix="qa-spouse"
        birth={birth}
        death={death}
        isLiving={isLiving}
        onBirth={setBirth}
        onDeath={setDeath}
        onLiving={setIsLiving}
      />

      <QuickAddActions
        disabled={mutation.isPending || !name.trim()}
        onCancel={onDone}
      />
    </form>
  );
}

// ─── Phase B3: Quick add parent ───────────────────────────────────

function QuickAddParent({
  clanId,
  personId,
  onBack,
  onDone,
}: {
  clanId: string;
  personId: string;
  onBack: (() => void) | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? "";

  const { data: focal } = useQuery({
    queryKey: queryKeys.person(personId, userId),
    queryFn: () => getPerson(personId),
    enabled: !!personId,
  });
  const { data: rels } = useQuery({
    queryKey: queryKeys.personRelationships(personId, userId),
    queryFn: () => getPersonRelationships(personId),
    enabled: !!personId,
  });

  const hasFather = !!rels?.parents.find((p) => p.gender === "M");
  const hasMother = !!rels?.parents.find((p) => p.gender === "F");
  const defaultRole: "M" | "F" = !hasFather ? "M" : !hasMother ? "F" : "M";

  const [name, setName] = useState("");
  const [role, setRole] = useState<"M" | "F">(defaultRole);
  const [roleTouched, setRoleTouched] = useState(false);
  const [birth, setBirth] = useState<CalendarDateValue>(EMPTY_CALENDAR_DATE);
  const [death, setDeath] = useState<CalendarDateValue>(
    EMPTY_LUNAR_CALENDAR_DATE,
  );
  const [isLiving, setIsLiving] = useState(true);
  const nameRef = useRef<HTMLInputElement>(null);

  if (rels && !roleTouched && role !== defaultRole) {
    setRole(defaultRole);
  }

  // Parent commonly shares surname with focal. Prefill on first load.
  const focalSurname = focal
    ? (focal.full_name.trim().split(/\s+/)[0] ?? "")
    : "";
  const parentPrefix = focalSurname ? focalSurname + " " : "";
  const parentInitRef = useRef(false);
  useEffect(() => {
    if (parentInitRef.current) return;
    if (!focal) return;
    if (parentPrefix) {
      setName(parentPrefix);
      setTimeout(() => focusAtEnd(nameRef.current), 0);
    }
    parentInitRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focal]);

  const bothFilled = hasFather && hasMother;
  // Auto-infer Cha/Mẹ from the typed name, but only when both slots
  // are still empty. Once one slot is filled the other role is forced
  // anyway (the opposite button is disabled), so inference would just
  // fight the user.
  const canInferRole = !hasFather && !hasMother;
  function onParentNameChange(v: string) {
    setName(v);
    if (!roleTouched && canInferRole) {
      const inferred = inferGenderFromName(v);
      if (inferred) setRole(inferred);
    }
  }

  const mutation = useMutation({
    mutationFn: async () => {
      if (!focal) throw new Error(t`Thiếu thông tin`);
      const parent = await createPerson({
        clan_id: clanId,
        full_name: name.trim(),
        gender: role,
        ...birthDeathPayload(birth, death, isLiving),
      });
      const existingOther = rels?.parents.find((p) => p.gender !== role);
      const family = await findOrCreateFamily({
        clanId,
        partnerA: { id: parent.id, gender: role },
        partnerB: existingOther
          ? { id: existingOther.id, gender: existingOther.gender }
          : null,
      });
      await updatePerson(focal.id, { birth_family_id: family.id });
      return { roleAdded: role };
    },
    onSuccess: async ({ roleAdded }) => {
      await invalidateClanData(queryClient, clanId);
      toast.success(roleAdded === "M" ? t`Đã thêm cha` : t`Đã thêm mẹ`, {
        description: name.trim(),
      });
      const willBeBoth =
        (roleAdded === "M" && hasMother) || (roleAdded === "F" && hasFather);
      if (willBeBoth) {
        onDone();
      } else {
        setRole(roleAdded === "M" ? "F" : "M");
        setRoleTouched(true);
        setName(parentPrefix);
        setBirth(EMPTY_CALENDAR_DATE);
        setDeath(EMPTY_LUNAR_CALENDAR_DATE);
        setIsLiving(true);
        setTimeout(() => focusAtEnd(nameRef.current), 0);
      }
    },
    onError: (e) =>
      toast.error(t`Không thêm được`, { description: (e as Error).message }),
  });

  if (bothFilled) {
    const name = focal?.full_name ?? t`Người này`;
    return (
      <div className="space-y-5 pb-4">
        {onBack && <BackToPickerButton onBack={onBack} />}
        <StateCard
          icon={<IconUsers />}
          title={t`Đã có đủ cha và mẹ`}
          description={t`${name} đã có cha và mẹ trên cây. Muốn sửa, hãy chạm vào thẻ của cha hoặc mẹ rồi chọn Chỉnh sửa.`}
          actions={
            <Button type="button" variant="outline" onClick={onDone}>
              <IconX className="h-4 w-4" />
              {t`Đóng`}
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || mutation.isPending) return;
        mutation.mutate(
          undefined,
          closesAfterSave(e) ? { onSuccess: onDone } : undefined,
        );
      }}
      className="icon-column space-y-5"
    >
      {onBack && <BackToPickerButton onBack={onBack} />}

      <QuickNameField
        id="quick_parent_name"
        label={role === "M" ? t`Tên cha` : t`Tên mẹ`}
        inputRef={nameRef}
        value={name}
        onChange={onParentNameChange}
      />

      <OptionSelect
        label={t`Vai trò`}
        ariaLabel={t`Vai trò cha mẹ`}
        value={role}
        onChange={(r) => {
          setRole(r);
          setRoleTouched(true);
        }}
        options={[
          {
            value: "M",
            label: hasFather ? t`Cha (đã có)` : t`Cha`,
            disabled: hasFather,
          },
          {
            value: "F",
            label: hasMother ? t`Mẹ (đã có)` : t`Mẹ`,
            disabled: hasMother,
          },
        ]}
      />

      <DateFields
        idPrefix="qa-parent"
        birth={birth}
        death={death}
        isLiving={isLiving}
        onBirth={setBirth}
        onDeath={setDeath}
        onLiving={setIsLiving}
      />

      <PanelActionBar>
        <Button type="button" variant="outline" onClick={onDone}>
          <IconX className="h-4 w-4 mr-1.5" />
          {t`Hủy`}
        </Button>
        <Button type="submit" disabled={mutation.isPending || !name.trim()}>
          <IconCheck className="h-4 w-4 mr-1.5" />
          {t`Lưu`}
        </Button>
      </PanelActionBar>
    </form>
  );
}
