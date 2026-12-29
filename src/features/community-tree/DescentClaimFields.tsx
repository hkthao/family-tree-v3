import { CheckControl } from "@/components/ui/check-control";
import { FieldRow } from "@/components/form/FieldRow";
import { TextField } from "@/components/form/TextField";
import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useState } from "react";

import { IconBook, IconClock, IconSearch } from "@/components/icons";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { communityErrorText, searchDescentAncestors } from "./api";
import type { DescentDraft } from "./descentClaims";
import { COMMUNITY_QUERY } from "./queryOptions";

export function DescentClaimFields({ draft, onChange, disabled }: {
  draft: DescentDraft;
  onChange: (value: DescentDraft) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const trimmed = name.trim();
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(trimmed), 350);
    return () => window.clearTimeout(timer);
  }, [trimmed]);

  const lookup = useQuery({
    queryKey: ["community", "descent-ancestors", query],
    queryFn: () => searchDescentAncestors(query),
    enabled: !disabled && !draft.ancestorId && query.length >= 2 && query === trimmed,
    ...COMMUNITY_QUERY,
  });
  const searching = !draft.ancestorId && trimmed.length >= 2;
  const waiting = query !== trimmed || lookup.isFetching;

  return (
    <fieldset disabled={disabled} className="space-y-3">
      <div className="space-y-1.5">
        <TextField
          id={id + "-ancestor"}
          label={t`Vị tổ trong dòng họ lịch sử`}
          icon={<IconSearch className="h-4 w-4" />}
          placeholder={t`Gõ ít nhất 2 ký tự để tìm vị tổ`}
          value={name}
          maxLength={120}
          onChange={(event) => {
            setName(event.target.value);
            onChange({ ...draft, ancestorId: "" });
          }}
        />
        {searching && (
          <div aria-live="polite" className="text-sm text-muted-foreground">
            {waiting ? t`Đang tải…` : lookup.isError ? communityErrorText(lookup.error.message) :
              lookup.data?.length === 0 ? t`Không tìm thấy vị tổ phù hợp.` : (
                <ul className="max-h-52 divide-y overflow-auto rounded-md border">
                  {lookup.data?.map((person) => (
                    <li key={person.id}>
                      <button type="button" className="w-full px-3 py-2 text-left hover:bg-soft"
                        onClick={() => {
                          setName(person.full_name);
                          onChange({ ...draft, ancestorId: person.id });
                        }}>
                        <span className="block font-medium text-foreground">{person.full_name}{person.birth_year ? ` (${person.birth_year})` : ""}</span>
                        {person.clan_name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
          </div>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id + "-evidence"}>{t`Căn cứ lời khai`}</Label>
        <FieldRow id={id + "-evidence"} label={t`Căn cứ lời khai`} icon={<IconBook className="h-4 w-4" />}>
        <Textarea id={id + "-evidence"}
          rows={2} maxLength={500} value={draft.evidence}
          placeholder={t`Gia phả giấy, bia, sắc phong hoặc truyền khẩu…`}
          onChange={(event) => onChange({ ...draft, evidence: event.target.value })} />
        </FieldRow>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id + "-gap"}>{t`Số đời thất truyền (nếu biết)`}</Label>
        <TextField id={id + "-gap"} label={t`Số đời thất truyền (nếu biết)`} icon={<IconClock className="h-4 w-4" />}
          type="number" min={1} max={999} step={1} value={draft.gap}
          onChange={(event) => onChange({ ...draft, gap: event.target.value })} />
      </div>
    </fieldset>
  );
}

export function DescentClaimToggle({ checked, onChange, disabled }: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2 text-sm">
      <CheckControl type="checkbox" className="mt-0.5"
        checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      {t`Khai hậu duệ của một vị tổ (không bắt buộc)`}
    </label>
  );
}
