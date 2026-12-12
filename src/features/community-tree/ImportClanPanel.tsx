import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { FilterableSelect } from "@/components/FilterableSelect";
import { IconBuildings, IconTree } from "@/components/icons";
import { Label } from "@/components/ui/label";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";

import { supabase } from "@/lib/supabase";

import { communityErrorText, importClan, syncClan } from "./api";

interface ClanRow {
  id: string;
  name: string;
  person_count: number | null;
}

/**
 * Ngăn kéo "Thêm dòng họ vào Đại gia phả". Một người chỉ có vài dòng họ công khai nên dùng ô CHỌN (không phải ô tìm kiếm).
 * Việc sao chép và kiểm quyền do server làm (community_import_clan); đây chỉ là giao diện. Admin hệ thống muốn thêm dòng họ
 * của người khác thì dùng công cụ MCP admin_dgp_import_clan.
 */
export function ImportClanPanel({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const [picked, setPicked] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const clans = useQuery({
    queryKey: ["community", "importable-clans"],
    enabled: open,
    queryFn: async (): Promise<ClanRow[]> => {
      const { data: auth } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from("clans")
        .select("id, name, person_count")
        .eq("owner_id", auth.user?.id ?? "")
        .eq("visibility", "public")
        .eq("public_show_tree", true)
        .order("name")
        .limit(50);
      if (error) throw new Error(error.message);
      return (data ?? []) as ClanRow[];
    },
  });
  const list = clans.data ?? [];
  // Chỉ có một dòng họ thì chọn sẵn.
  const current =
    list.find((c) => c.id === picked) ??
    (list.length === 1 ? list[0] : undefined);

  async function run(clan: ClanRow, kind: "import" | "sync") {
    setBusy(clan.id + kind);
    try {
      if (kind === "import") {
        const r = await importClan(clan.id);
        toast.success(
          r.imported > 0
            ? `Đã thêm ${r.imported} người của “${clan.name}” vào Đại gia phả.`
            : "Không có người mới để thêm.",
        );
      } else {
        const r = await syncClan(clan.id);
        toast.success(
          `Đã đồng bộ: ${r.updated} cập nhật, ${r.retired} đã rút khỏi danh bạ.`,
        );
      }
      qc.invalidateQueries({ queryKey: ["community"] });
      onDone();
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    } finally {
      setBusy(null);
    }
  }

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      guard={false}
      title="Thêm dòng họ vào Đại gia phả"
    >
      <div className="flex flex-1 flex-col space-y-4">
        <Callout tone="info">
          Chỉ dòng họ công khai (đang hiện cây ở trang công khai) mới thêm vào
          được. Người được sao chép sang Đại gia phả với mã mới; người còn sống
          không được đưa sang. Tên, năm sinh – mất và nơi sinh được cập nhật
          theo danh bạ dòng họ mỗi đêm. Quan hệ cha mẹ, vợ chồng được chụp một
          lần; dòng họ thêm người mới thì bấm “Thêm vào” lại để thêm.
        </Callout>

        {clans.isLoading && <p className="text-muted-foreground">Đang tải…</p>}
        {clans.data && list.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Bạn chưa có dòng họ công khai nào. Bật công khai và hiện cây ở phần
            Chia sẻ của dòng họ trước.
          </p>
        )}
        {list.length > 0 && (
          <div className="space-y-2">
            <Label htmlFor="ct-import-clan">Dòng họ của bạn</Label>
            <FilterableSelect
              id="ct-import-clan"
              icon={<IconBuildings className="h-4 w-4" />}
              value={current?.id ?? ""}
              onChange={setPicked}
              options={list.map((c) => ({
                value: c.id,
                label: `${c.name} (${c.person_count ?? 0} người)`,
              }))}
              emptyLabel="Chọn dòng họ…"
              filterPlaceholder="Gõ tên dòng họ để tìm (không cần dấu)"
              filterLabel="Tìm dòng họ"
              aria-label="Chọn dòng họ muốn thêm vào"
              required
            />
          </div>
        )}
        {current && (
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busy !== null}
              onClick={() => run(current, "import")}
            >
              <IconTree className="mr-1.5 h-4 w-4" />
              {busy === current.id + "import" ? "Đang thêm vào…" : "Thêm vào"}
            </Button>
            <Button
              variant="outline"
              disabled={busy !== null}
              onClick={() => run(current, "sync")}
            >
              {busy === current.id + "sync"
                ? "Đang đồng bộ…"
                : "Đồng bộ thông tin"}
            </Button>
          </div>
        )}
      </div>
    </SidePanel>
  );
}
