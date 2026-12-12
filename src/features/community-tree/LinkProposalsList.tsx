import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { IconTree } from "@/components/icons";
import { IconTile } from "@/components/IconTile";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";

import { communityErrorText, getLinkProposals, linkResolve } from "./api";
import { COMMUNITY_QUERY } from "./queryOptions";
import type { LinkProposal } from "./types";

function sentence(p: LinkProposal): string {
  return p.kind === "parent"
    ? `${p.a_name} là con của ${p.b_name}`
    : `${p.a_name} là vợ / chồng của ${p.b_name}`;
}

/** "Đề xuất nối": các đề xuất đang chờ bạn duyệt và do bạn gửi. Chấp nhận thì server mới kiểm lại và nối. */
export function LinkProposalsList({
  onOpenPerson,
}: {
  onOpenPerson: (personId: string) => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isLoading } = useQuery({
    queryKey: ["community", "linkprops"],
    queryFn: getLinkProposals,
    ...COMMUNITY_QUERY,
  });

  async function resolve(p: LinkProposal, accept: boolean) {
    try {
      await linkResolve(p.id, accept);
      toast.success(accept ? "Đã nối vào cây." : "Đã từ chối đề xuất.");
      qc.invalidateQueries({ queryKey: ["community"] });
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    }
  }

  if (isLoading)
    return (
      <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
        Đang tải…
      </div>
    );
  if (!data || data.length === 0)
    return (
      <EmptyState
        icon={<IconTree className="h-9 w-9" />}
        title="Không có đề xuất nối nào đang chờ"
        description="Khi ai đó đề xuất nối một người với người trong cây của bạn, bạn sẽ thấy ở đây để chấp nhận hoặc từ chối."
      />
    );

  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
      {data.map((p) => (
        <li key={p.id} className="flex gap-3 p-3">
          <IconTile icon={IconTree} tone="teal" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <button
              type="button"
              className="text-left text-sm font-medium hover:underline"
              onClick={() => onOpenPerson(p.a_id)}
            >
              {sentence(p)}
            </button>
            <p className="text-xs text-muted-foreground">
              {p.a_birth ?? "?"} → {p.b_birth ?? "?"} ·{" "}
              {new Date(p.at).toLocaleDateString("vi-VN")}
            </p>
            {p.note && (
              <p className="text-sm italic text-muted-foreground">“{p.note}”</p>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              {p.mine && <Chip tone="neutral">Bạn đề xuất · đang chờ</Chip>}
              {p.can_resolve && (
                <>
                  <Button size="sm" onClick={() => resolve(p, true)}>
                    Chấp nhận
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => resolve(p, false)}
                  >
                    Từ chối
                  </Button>
                </>
              )}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
