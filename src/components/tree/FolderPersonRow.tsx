import { t } from "@lingui/core/macro";
import { forwardRef, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  IconFemale,
  IconFrame,
  IconLayers,
  IconMale,
  IconMoreHorizontal,
  IconPencil,
  IconPlus,
  IconTree,
  IconUser,
} from "@/components/icons";
import { PersonAvatar } from "@/components/PersonAvatar";
import { AVATAR_STYLE_KEY } from "@/lib/familyChartAdapter";
import { generationColor, type FolderSpouse } from "@/lib/tree/folderModel";
import { cn } from "@/lib/utils";

export interface FolderActions {
  onDetail?: (id: string) => void;
  onTree?: (id: string) => void;
  onRelations?: (id: string) => void;
  onKinship?: (id: string) => void;
  canShowKinship?: (id: string) => boolean;
  onAdd?: (id: string) => void;
  onEdit?: (id: string) => void;
}

export const FolderIconButton = forwardRef<HTMLButtonElement, ComponentProps<"button">>(
  function FolderIconButton({ className, ...props }, ref) {
    return <button ref={ref} type="button" className={cn("folder-icon-button", className)} {...props} />;
  },
);

export function FolderPersonRow({
  person,
  name = person?.name ?? "",
  generation,
  meta,
  to,
  photoUrl,
  spouse = false,
  group = false,
  ghostClan,
  actions,
  onFocus,
}: {
  person: FolderSpouse | null;
  name?: string;
  generation: number | null;
  meta: string;
  to?: string;
  photoUrl?: string;
  spouse?: boolean;
  group?: boolean;
  ghostClan?: string;
  actions?: FolderActions;
  onFocus?: () => void;
}) {
  const size = spouse ? 28 : 34;
  let useIllustration = false;
  try {
    useIllustration = !!localStorage.getItem(AVATAR_STYLE_KEY);
  } catch {
    // Storage can be disabled in private browsing.
  }
  const color = generationColor(generation);
  const Gender = person?.gender === "M" ? IconMale : IconFemale;
  const content = (
    <>
      {person && (
        <span
          aria-hidden="true"
          className={cn("folder-avatar", ghostClan && "folder-ghost")}
          style={{ "--folder-avatar-ring": color ?? "transparent", "--folder-avatar-size": `${size}px` } as CSSProperties}
        >
          {photoUrl || useIllustration ? (
            <PersonAvatar gender={person.gender} photoUrl={photoUrl} size={size - 4} />
          ) : (
            person.name.trim().split(/\s+/u).slice(-2).map((part) => Array.from(part)[0]).join("")
          )}
        </span>
      )}
      <span className="folder-person-text">
        <span className="folder-name">
          {name}
          {person && (
            <>
              <Gender aria-hidden="true" className={person.gender === "M" ? "folder-male" : "folder-female"} />
              <span className="sr-only">{person.gender === "M" ? t` (nam)` : t` (nữ)`}</span>
            </>
          )}
        </span>
        <span className="folder-meta">
          {!spouse && color && (
            <span className="folder-seal" title={t`Đời ${generation ?? "?"}`} aria-label={t`Đời ${generation ?? "?"}`}>
              {generation}
            </span>
          )}
          <span>
            {meta}
            {ghostClan && <span className="folder-seal folder-clan-seal">{ghostClan}</span>}
          </span>
        </span>
      </span>
    </>
  );

  return (
    <div className={cn("folder-person", spouse && "folder-spouse", group && "folder-marriage")}>
      {spouse && <span className="folder-marriage-symbol" aria-hidden="true">⚭</span>}
      {to ? (
        <Link to={to} className="folder-person-content">{content}</Link>
      ) : (
        <span className="folder-person-content" title={ghostClan ? t`Dâu/rể bên ${ghostClan}` : undefined}>
          {content}
        </span>
      )}
      {person && to && <FolderPersonMenu person={person} to={to} actions={actions} onFocus={onFocus} />}
    </div>
  );
}

function FolderPersonMenu({
  person: { id, name },
  to,
  actions,
  onFocus,
}: {
  person: FolderSpouse;
  to: string;
  actions?: FolderActions;
  onFocus?: () => void;
}) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const label = t`Thao tác với ${name}`;

  useLayoutEffect(() => {
    const button = trigger.current;
    const popup = menu.current;
    if (!open || !button || !popup) return;

    // The top layer escapes the tree's scrolling and stacking contexts.
    if (typeof popup.showPopover === "function") {
      popup.setAttribute("popover", "manual");
      popup.showPopover();
    }
    const place = (event?: Event) => {
      if (event?.target === popup) return;
      const viewport = window.visualViewport;
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const right = left + (viewport?.width ?? document.documentElement.clientWidth);
      const bottom = top + (viewport?.height ?? document.documentElement.clientHeight);
      const rect = button.getBoundingClientRect();
      const scroll = button.closest(".folder-scroll")?.getBoundingClientRect();
      if (scroll && (rect.bottom <= scroll.top || rect.top >= scroll.bottom ||
          rect.right <= scroll.left || rect.left >= scroll.right)) {
        setOpen(false);
        return;
      }
      const margin = 8;
      const gap = 8;
      popup.style.maxWidth = `${right - left - 2 * margin}px`;
      const below = bottom - rect.bottom - gap - margin;
      const above = rect.top - top - gap - margin;
      const flip = popup.scrollHeight > below && above > below;
      popup.style.maxHeight = `${Math.max(44, flip ? above : below)}px`;
      popup.style.left = `${Math.max(left + margin, Math.min(rect.right - popup.offsetWidth, right - margin - popup.offsetWidth))}px`;
      popup.style.top = `${flip ? rect.top - gap - popup.offsetHeight : rect.bottom + gap}px`;
    };

    place();
    popup.querySelector("button")?.focus({ preventScroll: true });
    const viewport = window.visualViewport;
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
      popup.hidePopover?.();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node &&
          !menu.current?.contains(event.target) &&
          !trigger.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  const items = [
    { icon: IconUser, label: t`Xem chi tiết`, select: () => actions?.onDetail ? actions.onDetail(id) : navigate(to) },
    { icon: IconFrame, label: t`Xem riêng nhánh này`, select: onFocus, accessibleLabel: t`Xem riêng nhánh ${name}` },
    { icon: IconTree, label: t`Xem nhánh trên cây`, select: actions?.onTree && (() => actions.onTree?.(id)) },
    { icon: IconLayers, label: t`Quan hệ và dòng dõi`, select: actions?.onRelations && (() => actions.onRelations?.(id)) },
    {
      icon: FolderKinshipIcon, label: t`Tôi gọi người này là gì?`,
      select: actions?.onKinship && actions.canShowKinship?.(id) !== false ? () => actions.onKinship?.(id) : undefined,
    },
    { icon: IconPlus, label: t`Thêm người`, select: actions?.onAdd && (() => actions.onAdd?.(id)), edit: true },
    { icon: IconPencil, label: t`Chỉnh sửa`, select: actions?.onEdit && (() => actions.onEdit?.(id)), edit: true },
  ];
  const firstEdit = items.find((item) => item.edit && item.select);

  return (
    <div
      className="folder-person-menu"
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <FolderIconButton
        ref={trigger}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <IconMoreHorizontal />
      </FolderIconButton>
      {open && (
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label={label}
          className="folder-menu"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              close();
              return;
            }
            if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
            event.preventDefault();
            const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
            const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
            const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
              : (current + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
            buttons[next]?.focus();
          }}
        >
          {items.filter((item) => item.select).map((item) => (
            <div key={item.label} role="presentation">
              {firstEdit === item && <div className="folder-menu-divider" role="separator" />}
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                aria-label={item.accessibleLabel}
                title={item.accessibleLabel ? t`Xem riêng nhánh này trở xuống` : undefined}
                onClick={() => {
                  close();
                  item.select?.();
                }}
              >
                <item.icon aria-hidden="true" />
                {item.label}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FolderKinshipIcon(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4a2 2 0 0 1-2-2zM8 8h8M8 12h5" />
    </svg>
  );
}
