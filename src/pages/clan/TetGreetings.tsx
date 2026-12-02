import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { IconCopy, IconSparkles } from "@/components/icons";
import { ShareCardDialog } from "@/components/ShareCardDialog";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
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

/** Tab "Chúc Tết" (Lịch): chọn người gửi + người nhận → app suy xưng hô, gợi ý lời chúc theo vai vế, sao chép hoặc làm thiệp. Không tự gửi. */
export default function TetGreetings() {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const toast = useToast();
  const userId = user?.id ?? "";
  const isMember = effectiveRole(clan) !== null;
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [tone, setTone] = useState<GreetingTone>("warm");
  const [manualAudience, setManualAudience] = useState<GreetingAudience | "">(
    "",
  );
  const [cardText, setCardText] = useState<string | null>(null);
  const [pick, setPick] = useState(0);
  const [edits, setEdits] = useState<Record<string, string>>({});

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
  const to = toId ? data?.byId.get(toId) : undefined;
  const autoAudience = kin ? audienceFromTerm(kin.aCallsB) : null;
  const audience = manualAudience || autoAudience;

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

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t`Đã sao chép`);
    } catch {
      toast.error(t`Không sao chép được`);
    }
  }

  if (!isMember)
    return (
      <p className="text-sm text-muted-foreground">
        {t`Bạn cần là thành viên dòng họ để dùng phần này.`}
      </p>
    );

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {t`Chọn người gửi và người nhận, app suy ra cách xưng hô và gợi ý lời chúc phù hợp. App không tự gửi: bạn sao chép lời chúc hoặc làm thiệp rồi gửi qua Zalo, Facebook.`}
      </p>
      {isLoading && (
        <p className="text-muted-foreground">{t`Đang tải danh bạ…`}</p>
      )}
      <div className="space-y-4 rounded-lg border bg-card p-4">
        {data && (
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                [t`Người gửi`, fromId, setFromId],
                [t`Người nhận`, toId, setToId],
              ] as const
            ).map(([label, value, set]) => (
              <div key={label} className="space-y-1.5">
                <Label>{label}</Label>
                <Select
                  value={value}
                  onChange={(e) => set(e.target.value)}
                  aria-label={label}
                >
                  <option value="">{t`Chọn người…`}</option>
                  {data.ordered.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name}
                      {p.birth_year ? ` (${p.birth_year})` : ""}
                    </option>
                  ))}
                </Select>
              </div>
            ))}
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

        <div className="grid gap-3 sm:grid-cols-2">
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

        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!draft.trim()}
            onClick={() => copy(draft)}
          >
            <IconCopy className="mr-1.5 h-4 w-4" />
            {t`Sao chép`}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!draft.trim()}
            onClick={() => setCardText(draft)}
          >
            <IconSparkles className="mr-1.5 h-4 w-4" />
            {t`Làm thiệp`}
          </Button>
        </div>
      </div>

      {cardText !== null && (
        <ShareCardDialog
          key={cardText}
          open
          onClose={() => setCardText(null)}
          clanName={clan.name}
          shareUrl=""
          clanId={clan.id}
          initialTitle={
            to ? t`Chúc mừng năm mới, ${call}` : t`Chúc mừng năm mới`
          }
          initialExcerpt={cardText}
          defaultGenre="tet"
        />
      )}
    </div>
  );
}
