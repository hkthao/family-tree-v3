import { currentIntlTag } from "@/lib/i18n";
import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { IconClock, IconTree } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";

import { communityErrorText, getLinkProposals, linkResolve } from "./api";
import { matchText } from "./matchText";
import { COMMUNITY_QUERY } from "./queryOptions";
import type { LinkProposal } from "./types";

function sentence(p: LinkProposal): string {
  return p.kind === "parent"
    ? t`${p.a_name} là con của ${p.b_name}`
    : t`${p.a_name} là vợ / chồng của ${p.b_name}`;
}

/** "Đề xuất nối": các đề xuất đang chờ bạn duyệt và do bạn gửi. Chấp nhận thì server mới kiểm lại và nối. */
export function LinkProposalsList({
  onOpenPerson,
  hideWhenEmpty = false,
  q = "",
}: {
  onOpenPerson: (personId: string) => void;
  /** Không có đề xuất nào thì không vẽ gì (dùng khi nằm trong màn Thông báo). */
  hideWhenEmpty?: boolean;
  /** Từ khoá ở ô tìm của màn Thông báo. */
  q?: string;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const { data: all, isLoading } = useQuery({
    queryKey: ["community", "linkprops"],
    queryFn: getLinkProposals,
    ...COMMUNITY_QUERY,
  });
  const data = all?.filter((p) => matchText(sentence(p), q));

  async function resolve(p: LinkProposal, accept: boolean) {
    try {
      await linkResolve(p.id, accept);
      toast.success(accept ? t`Đã nối vào cây.` : t`Đã từ chối đề xuất.`);
      qc.invalidateQueries({ queryKey: ["community"] });
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    }
  }

  if (hideWhenEmpty && (isLoading || !data || data.length === 0)) return null;
  if (isLoading)
    return (
      <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
        <Trans>Đang tải…</Trans>
      </div>
    );
  if (!data || data.length === 0)
    return (
      <EmptyState
        icon={<IconTree className="h-9 w-9" />}
        title={t`Không có đề xuất nối nào đang chờ`}
        description={t`Khi ai đó đề xuất nối một người với người trong cây của bạn, bạn sẽ thấy ở đây để chấp nhận hoặc từ chối.`}
      />
    );

  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
      {data.map((p) => (
        <li key={p.id} className="p-3 transition-colors hover:bg-muted/40">
          <div className="min-w-0 space-y-1.5">
            <button
              type="button"
              className="text-left text-sm font-medium hover:underline"
              onClick={() => onOpenPerson(p.a_id)}
            >
              {sentence(p)}
            </button>
            {p.note && (
              <p className="text-sm italic text-muted-foreground">“{p.note}”</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex flex-wrap items-center gap-1.5">
                {p.can_resolve && (
                  <>
                    <Button size="sm" onClick={() => resolve(p, true)}>
                      <Trans>Chấp nhận</Trans>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => resolve(p, false)}
                    >
                      <Trans>Từ chối</Trans>
                    </Button>
                  </>
                )}
              </span>
              <span className="ml-auto flex flex-wrap items-center justify-end gap-1.5 [&>*]:shrink-0">
                {p.mine && <Chip tone="neutral"><Trans>Bạn đề xuất · đang chờ</Trans></Chip>}
                <Chip tone="neutral">
                  {p.a_birth ?? "?"} → {p.b_birth ?? "?"}
                </Chip>
                <Chip tone="neutral" icon={<IconClock className="h-3 w-3" />}>
                  {new Date(p.at).toLocaleDateString(currentIntlTag())}
                </Chip>
              </span>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
