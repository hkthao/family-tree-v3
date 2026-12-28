import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { IconCopy, IconLayers, IconSend, IconShare2, IconTree, IconTrash } from "@/components/icons";
import { KhoeButton } from "@/components/KhoeButton";
import { PanelLink } from "@/components/panel/PanelLink";
import type { PersonRow } from "@/lib/queries/persons";
import type { PersonCommunityInfo } from "@/lib/queries/community";
import { t } from "@lingui/core/macro";
import { formatDate } from "@/lib/formatDate";

export function PersonActionsMenu({ person, clanId, clanName, genOffset, canCreateQr, canEdit, showKhoe, canCopy, community, onInvite, onDelete, onBranch }: {
  person: PersonRow; clanId: string; clanName: string; genOffset: number; canCreateQr: boolean;
  canEdit: boolean; showKhoe: boolean; canCopy: boolean; community?: PersonCommunityInfo; onInvite?: (p: PersonRow) => void; onDelete?: (p: PersonRow) => void; onBranch?: (p: PersonRow) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = button.current?.getBoundingClientRect();
      const height = menu.current?.getBoundingClientRect().height ?? 420;
      if (!rect) return;
      const below = rect.bottom + 4;
      const top = below + height <= innerHeight - 8 ? below : Math.max(8, rect.top - height - 4);
      setPos({ top, left: Math.max(8, Math.min(rect.right - 260, innerWidth - 268)) });
    };
    place();
    requestAnimationFrame(place);
    window.addEventListener("resize", place);
    const close = (e: Event) => { if (!menu.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close); window.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", close); window.removeEventListener("keydown", key); window.removeEventListener("resize", place); };
  }, [open]);
  const item = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-soft";
  const action = (label: string, icon: ReactNode, fn: () => void, danger = false) => <button role="menuitem" type="button" className={`${item} ${danger ? "text-destructive" : ""}`} onClick={() => { setOpen(false); fn(); }}>{icon}{label}</button>;
  return <>
    <button ref={button} type="button" aria-label={t`Thao tác với ${person.full_name}`} aria-expanded={open} onClick={() => setOpen(v => !v)} className="absolute right-2 top-2 z-10 grid size-11 place-items-center rounded-full text-xl text-muted-foreground hover:bg-soft">···</button>
    {open && createPortal(<div ref={menu} role="menu" className="fixed z-[70] max-h-[calc(100dvh-16px)] w-[260px] overflow-y-auto rounded-2xl border bg-card p-1.5 shadow-xl" style={{ top: Math.max(8, pos.top), left: pos.left }}>
      {onInvite && action(t`Mời góp thông tin`, <IconSend className="size-4" />, () => onInvite(person))}
      {canEdit && onBranch && action(t`Đổi chi`, <IconTree className="size-4" />, () => onBranch(person))}
      {showKhoe && <Link role="menuitem" onClick={() => setOpen(false)} to={`/clans/${clanId}/people?view=relations&p=${person.id}`} className={item}><IconShare2 className="size-4" />{t`Tra cứu quan hệ`}</Link>}
      {showKhoe && <Link role="menuitem" onClick={() => setOpen(false)} to={`/clans/${clanId}/people?view=ladder&p=${person.id}`} className={item}><IconLayers className="size-4" />{t`Quan hệ và dòng dõi`}</Link>}
      {showKhoe && <div role="menuitem" className={item}><KhoeButton variant="ghost" className="min-h-11 justify-start px-0" clanId={clanId} clanName={clanName} genOffset={genOffset} canCreateQr={canCreateQr} person={{ id: person.id, full_name: person.full_name, generation: person.generation, photo_path: person.photo_path }} /></div>}
      {canCopy && <PanelLink role="menuitem" onClick={() => setOpen(false)} to={`/clans/${clanId}/people/new?from=${person.id}`} panel="person-new" panelParams={{ pfrom: person.id }} className={item}><IconCopy className="size-4" />{t`Sao chép`}</PanelLink>}
      {canEdit && onDelete && <div className="my-1 border-t" />}
      {canEdit && onDelete && action(t`Xoá`, <IconTrash className="size-4" />, () => onDelete(person), true)}
      <div className="my-1 border-t" />
      <p className="px-3 py-1 text-xs text-muted-foreground">{community?.total ?? 0} {t`đóng góp`}{community?.pending ? ` · ${community.pending} ${t`chờ duyệt`}` : ""}</p>
      <div className="px-3 py-1 text-xs text-muted-foreground">
        <p>{t`Tạo`} {formatDate(person.created_at) ?? "—"}</p>
        <p>{t`Cập nhật`} {formatDate(person.updated_at) ?? "—"}</p>
      </div>
    </div>, document.body)}
  </>;
}
