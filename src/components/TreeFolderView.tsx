import { useQuery } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";

import {
  IconChevronDown,
  IconChevronsDown,
  IconChevronsUp,
  IconInfo,
  IconPlus,
  IconTree,
  IconUser,
  IconUsers,
} from "@/components/icons";
import { TreeBackdrop } from "@/components/tree/TreeBackdrop";
import type { Backdrop } from "@/lib/tree/viewPrefs";
import { SearchInput } from "@/components/SearchInput";
import { LoadingState } from "@/components/LoadingState";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import {
  FolderIconButton,
  FolderPersonRow,
  type FolderActions,
} from "@/components/tree/FolderPersonRow";
import "@/components/tree/tree-folder.css";
import { nameFontFamily, readNameFontId } from "@/lib/tree/nameFonts";
import { getSignedPhotoUrlMap, PHOTO_URL_STALE_MS } from "@/lib/photoUpload";
import { useAuth } from "@/hooks/useAuth";
import { getInlawGhostSpouses } from "@/lib/queries/person-links";
import {
  loadFolderNode,
  loadFolderRoots,
  loadFolderPerson,
  loadUnlinked,
} from "@/lib/queries/treeFolder";
import type { TreeSource } from "@/lib/queries/tree";
import {
  generationColor,
  groupLabel,
  visibleGhostSpouses,
  type FolderChild,
  type FolderGroup,
  type GhostSpouseSource,
} from "@/lib/tree/folderModel";

import { Trans } from "@lingui/react/macro";
import { plural, t } from "@lingui/core/macro";
/**
 * Cây gia phả kiểu THƯ MỤC — bung tới đâu tải tới đó.
 *
 * Vì sao thêm kiểu xem này bên cạnh 2D/3D: hai kiểu kia kéo cả dòng họ
 * về rồi mới vẽ, mà ở đây 9.000 người là chuyện thường — trên điện thoại
 * yếu là đứng hình. Cây thư mục chỉ tải đúng nhánh đang mở, nên mở được
 * dòng họ lớn ở bất cứ máy nào, và đọc theo dòng thì dễ dò tên hơn là
 * nhìn sơ đồ.
 *
 * Cách hiển thị vợ/con theo đúng quyết định đã chốt — xem
 * lib/tree/folderModel.ts để biết mỗi luật dựa trên số đo nào.
 */

/**
 * URL ảnh đã ký cho một nhóm người.
 *
 * Ký theo TỪNG NHÁNH đang mở, không ký cả dòng họ: chín nghìn chữ ký cho
 * mấy chục người đang nhìn là phí, và Storage cũng không thích.
 */
function usePhotoUrls(paths: (string | null)[]): Map<string, string> {
  const list = paths.filter((p): p is string => !!p).sort();
  const { data } = useQuery({
    queryKey: ["folder-photos", list.join(",")],
    queryFn: () => getSignedPhotoUrlMap(list),
    enabled: list.length > 0,
    staleTime: PHOTO_URL_STALE_MS,
  });
  return data ?? new Map();
}

/**
 * Dâu/rể nằm ở dòng họ thông gia, tra theo người trong họ này.
 *
 * Để trong context chứ không truyền xuống từng tầng: cây thư mục đệ quy
 * không giới hạn độ sâu, truyền tay thì mọi tầng đều phải mang hộ một
 * thứ mà hầu hết dòng không dùng tới.
 */
const GhostSpouseContext = createContext<Map<string, GhostSpouseSource[]>>(
  new Map(),
);

/** Năm sinh–mất. Tách hàm vì dùng ở cả người lẫn vợ/chồng. */
function metaLine(p: {
  birthYear: number | null;
  deathYear: number | null;
  isLiving: boolean;
}): string {
  if (!p.birthYear && !p.deathYear) return "";
  return `${p.birthYear ?? "?"}–${p.deathYear ?? (p.isLiving ? t`nay` : "?")}`;
}

/**
 * "Mở rộng / Thu gọn tất cả": mỗi lần bấm tăng `tick`; mỗi nút nghe tick đổi
 * rồi tự mở/đóng. Cây tải theo nhánh nên "tất cả" có chặn độ sâu — mở hết
 * một dòng họ chín nghìn người là chín nghìn lượt truy vấn.
 */
const EXPAND_ALL_DEPTH = 6;
type ExpandState = { mode: "expand" | "collapse" | null; tick: number };
const NO_EXPAND: ExpandState = { mode: null, tick: 0 };
const ExpandCtx = createContext<ExpandState>(NO_EXPAND);

/** "Xem riêng nhánh": null khi không có chỗ để chuyển (ví dụ danh sách chưa gắn vào cây). */
const FocusCtx = createContext<{
  focusId: string | null;
  onFocus: ((p: FolderChild) => void) | null;
}>({ focusId: null, onFocus: null });

const FolderActionsContext = createContext<FolderActions>({});

export function TreeFolderView({
  clanId,
  source,
  focusId = null,
  onFocusChange,
  personActions,
  help,
  backdrop = "none",
  canAdd = false,
}: {
  /** Người xem được thêm người: dòng họ trống thì hiện link thêm Thuỷ tổ. */
  canAdd?: boolean;
  clanId: string;
  source: TreeSource;
  /** Nền chọn ở Tuỳ chọn cây, dùng chung với cây 2D. */
  backdrop?: Backdrop;
  /** Người đang chọn ở ô chọn chung của trang Cây: chỉ vẽ nhánh của người này (null = cả cây). */
  focusId?: string | null;
  onFocusChange?: (id: string | null) => void;
  personActions?: FolderActions;
  help?: ReactNode;
}) {
  const { user } = useAuth();

  // Nhánh đang xem riêng: chỉ vẽ người này và con cháu. Cây đầy đủ được GIẤU
  // chứ không gỡ, để quay lại vẫn giữ nguyên các nhánh đã bung.
  const [focus, setFocus] = useState<FolderChild | null>(null);
  const focusCtx = useMemo(
    () => ({
      focusId: focus?.id ?? null,
      onFocus: (p: FolderChild) => {
        setFocus(p);
        onFocusChange?.(p.id);
      },
    }),
    [focus, onFocusChange],
  );
  // Chọn người ở ô chung: tải đúng người đó theo id rồi xem riêng nhánh.
  const pickedQ = useQuery({
    queryKey: ["folder-person", clanId, source, focusId],
    queryFn: () => loadFolderPerson(clanId, focusId!, source),
    enabled: !!focusId && focus?.id !== focusId,
  });
  useEffect(() => {
    if (!focusId) return setFocus(null);
    if (pickedQ.data?.id === focusId) setFocus(pickedQ.data);
  }, [focusId, pickedQ.data]);
  // Chưa tải xong người vừa chọn thì không để nhánh cũ đứng dưới tên mới.
  const waiting = !!focusId && focus?.id !== focusId;
  // Cây đầy đủ và nhánh xem riêng giữ lệnh bung/thu riêng: bấm ở nhánh không đụng tới cây đang giấu.
  const [rootExpand, setRootExpand] = useState<ExpandState>(NO_EXPAND);
  const [branchExpand, setBranchExpand] = useState<ExpandState>(NO_EXPAND);
  useEffect(() => setBranchExpand(NO_EXPAND), [focus?.id]);
  const bump = (mode: "expand" | "collapse") =>
    (focus ? setBranchExpand : setRootExpand)((e) => ({ mode, tick: e.tick + 1 }));

  const rootsQ = useQuery({
    queryKey: ["folder-roots", clanId, source],
    queryFn: () => loadFolderRoots(clanId, source),
  });

  // Dâu/rể ở dòng họ thông gia. Tải rời, KHÔNG chặn cây: hỏng hay chậm
  // thì cây vẫn vẽ, chỉ thiếu mấy ô viền đứt — y như cây 2D.
  const ghostQ = useQuery({
    queryKey: ["folder-ghosts", clanId, user?.id ?? "anon"],
    queryFn: () => getInlawGhostSpouses(clanId),
    enabled: !!user,
    staleTime: 60_000,
    retry: false,
  });
  const ghostsByPerson = useMemo(() => {
    const m = new Map<string, GhostSpouseSource[]>();
    for (const g of ghostQ.data ?? []) {
      const arr = m.get(g.localPersonId) ?? [];
      arr.push(g);
      m.set(g.localPersonId, arr);
    }
    return m;
  }, [ghostQ.data]);

  if (rootsQ.isLoading) return <LoadingState label={t`Đang tải gốc cây…`} />;
  if (rootsQ.error)
    return <ErrorState error={rootsQ.error} onRetry={() => rootsQ.refetch()} />;

  const { roots, orphanCount } = rootsQ.data!;
  const nameFont = readNameFontId();
  const serif = '"Noto Serif", Georgia, serif';

  return (
    <GhostSpouseContext.Provider value={ghostsByPerson}>
      <ExpandCtx.Provider value={rootExpand}>
        <FocusCtx.Provider value={focusCtx}>
          <FolderActionsContext.Provider value={personActions ?? {}}>
            <section
              className="folder-view"
              aria-label={t`Cây thư mục`}
              style={{ fontFamily: nameFont === "default" ? serif : `${nameFontFamily(nameFont)}, ${serif}` }}
            >
              <div className="folder-hint on-bg print-hide">
                <IconInfo className="size-[18px] shrink-0" />
                <span className="min-w-0 flex-1">{t`Bấm mũi tên để mở nhánh con.`}</span>
                {(focus || roots.some((r) => r.hasChildren)) && (
                  <span className="folder-hint-tools">
                    <FolderIconButton
                      onClick={() => bump("expand")}
                      aria-label={t`Mở rộng tất cả`}
                      title={t`Mở rộng tất cả (tới ${EXPAND_ALL_DEPTH} đời; sâu hơn thì bấm mũi tên từng người)`}
                    >
                      <IconChevronsDown />
                    </FolderIconButton>
                    <FolderIconButton
                      onClick={() => bump("collapse")}
                      aria-label={t`Thu gọn tất cả`}
                      title={t`Thu gọn tất cả`}
                    >
                      <IconChevronsUp />
                    </FolderIconButton>
                  </span>
                )}
              </div>
              <div data-stage="" className="folder-frame">
                <TreeBackdrop backdrop={backdrop} folder />
                <div className="folder-scroll" data-help={help ? "" : undefined}>
                  {waiting && (pickedQ.error
                    ? <ErrorState error={pickedQ.error} onRetry={() => pickedQ.refetch()} />
                    : <LoadingState label={t`Đang tải nhánh…`} />)}
                  {!waiting && focus && (
                    <div className="folder-focus">
                      <IconTree className="size-4 shrink-0" />
                      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                        <Trans>Nhánh <strong className="text-foreground">{focus.name}</strong> trở xuống</Trans>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setFocus(null);
                          onFocusChange?.(null);
                        }}
                        className="folder-focus-link"
                      >
                        {t`Xem cả cây`}
                      </button>
                    </div>
                  )}
                  {!waiting && focus && (
                    <ExpandCtx.Provider value={branchExpand}>
                      <ul className="folder-list">
                        <PersonNode
                          key={focus.id}
                          clanId={clanId}
                          source={source}
                          person={focus}
                          reserveArrow={focus.hasChildren}
                          defaultOpen
                        />
                      </ul>
                    </ExpandCtx.Provider>
                  )}
                  {/* Giữ các nhánh đang mở khi chuyển sang xem riêng. */}
                  <div className={focus || waiting ? "hidden" : "folder-default"}>
                    {roots.length === 0 && orphanCount === 0 && (
                      <div className="folder-empty">
                        <EmptyState
                          icon={<IconTree />}
                          title={t`Chưa có dữ liệu`}
                          description={canAdd ? t`Bắt đầu bằng cách thêm Thuỷ tổ và người thân.` : undefined}
                          primary={canAdd ? {
                            to: `/clans/${clanId}/people/new`,
                            label: t`Thêm Thuỷ tổ`,
                            icon: <IconPlus />,
                          } : undefined}
                        />
                      </div>
                    )}
                    <ul className="folder-list">
                      {roots.map((r) => (
                        <PersonNode
                          key={r.id}
                          clanId={clanId}
                          source={source}
                          person={r}
                          reserveArrow={roots.some((x) => x.hasChildren)}
                          defaultOpen
                        />
                      ))}
                    </ul>

                    {orphanCount > 0 && (
                      <UnlinkedSection
                        clanId={clanId}
                        source={source}
                        count={orphanCount}
                      />
                    )}
                  </div>
                </div>
                {help}
              </div>
            </section>
          </FolderActionsContext.Provider>
        </FocusCtx.Provider>
      </ExpandCtx.Provider>
    </GhostSpouseContext.Provider>
  );
}

/** Kết quả tìm theo tên — mỗi người vẫn bung được con cháu ngay tại chỗ. */
function PersonNode({
  clanId,
  source,
  person,
  defaultOpen = false,
  note,
  branch = false,
  reserveArrow = true,
  depth = 0,
}: {
  clanId: string;
  source: TreeSource;
  person: FolderChild;
  /** Tầng so với gốc — để "Mở rộng tất cả" biết dừng ở đâu. */
  depth?: number;
  defaultOpen?: boolean;
  /** Ghi chú thêm ở dòng phụ — kết quả tìm kiếm dùng để nêu cha mẹ. */
  note?: string;
  /** Là con treo dưới một người khác → vẽ nét nối vào đường gióng. */
  branch?: boolean;
  /**
   * Danh sách phẳng (gốc, kết quả tìm, chưa gắn vào cây): có chừa ô mũi
   * tên cho người không có con hay không. Chỉ chừa khi trong danh sách
   * CÓ người bung được — để ảnh thẳng cột; còn cả danh sách không ai có
   * con thì ô trống đó chỉ là khoảng thụt lề thừa.
   */
  reserveArrow?: boolean;
}) {
  const expandCtx = useContext(ExpandCtx);
  const focusCtx = useContext(FocusCtx);
  const canAutoOpen = person.hasChildren && depth < EXPAND_ALL_DEPTH;
  // Nút mới mọc ra giữa lúc đang "mở rộng tất cả" cũng tự mở tiếp.
  const [open, setOpen] = useState(
    defaultOpen || (expandCtx.mode === "expand" && canAutoOpen),
  );
  const seenTick = useRef(expandCtx.tick);
  useEffect(() => {
    if (seenTick.current === expandCtx.tick) return;
    seenTick.current = expandCtx.tick;
    if (expandCtx.mode === "expand") {
      if (canAutoOpen) setOpen(true);
    } else if (expandCtx.mode === "collapse") {
      setOpen(false);
    }
  }, [expandCtx, canAutoOpen]);

  // Chỉ tải khi đã mở — đó là toàn bộ lý do có kiểu xem này.
  const nodeQ = useQuery({
    queryKey: ["folder-node", clanId, person.id, source],
    queryFn: () => loadFolderNode(clanId, person.id, source),
    enabled: open,
  });

  // `?? []` KHÔNG thừa: bản ghi nằm trong cache lưu ở máy người dùng có
  // thể do bản cũ ghi, chưa có field này. Thiếu nó thì cả trang cây trắng
  // xoá thay vì chỉ thiếu tên vợ/chồng — cái giá quá đắt cho một field.
  const allSpouses = person.spouses ?? [];

  // Dâu/rể bên dòng họ thông gia — bỏ những người mà chính họ này đã tự
  // ghi rồi, kẻo cùng một người đứng hai lần cạnh nhau.
  const ghostsHere = useContext(GhostSpouseContext).get(person.id) ?? [];
  const ghosts = visibleGhostSpouses(allSpouses, ghostsHere);

  // Đã bung ra mà người này có NHIỀU cuộc hôn nhân thì các nhóm bên dưới
  // đã nêu từng người vợ/chồng rồi — nhắc lại trên dòng là thừa. Còn khi
  // đang đóng thì phải nêu, nếu không người chưa có con (không có mũi
  // tên để bung) sẽ chẳng bao giờ thấy vợ/chồng mình đâu.
  const showsGroups = open && (nodeQ.data?.groups.length ?? 0) > 0;
  const spouses = showsGroups ? [] : allSpouses;

  const photoUrls = usePhotoUrls([
    person.photoPath,
    ...spouses.map((sp) => sp.photoPath),
  ]);

  const meta = [metaLine(person), note].filter(Boolean).join(" · ");

  const actions = useContext(FolderActionsContext);
  const canFocus = person.hasChildren && focusCtx.onFocus && focusCtx.focusId !== person.id;
  const toggleLabel = open ? t`Thu gọn ${person.name}` : t`Mở ${person.name}`;

  return (
    <li className={branch ? `folder-branch ${person.hasChildren ? "" : "folder-leaf"}` : undefined}>
      <div className="folder-row" style={folderGeneration(person.generation)}>
        {person.hasChildren ? (
          <FolderIconButton
            className="folder-branch-toggle"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={toggleLabel}
            title={toggleLabel}
          >
            <IconChevronDown className={open ? "" : "folder-chevron-closed"} />
          </FolderIconButton>
        ) : !branch && reserveArrow ? <span className="folder-arrow-space" aria-hidden /> : null}

        <div className="folder-people">
          <FolderPersonRow
            person={person}
            generation={person.generation}
            meta={meta}
            to={`/clans/${clanId}/people/${person.id}`}
            photoUrl={person.photoPath ? photoUrls.get(person.photoPath) : undefined}
            actions={actions}
            onFocus={canFocus ? () => focusCtx.onFocus?.(person) : undefined}
          />
          {spouses.map((spouse) => (
            <FolderPersonRow
              key={spouse.id}
              person={spouse}
              spouse
              generation={person.generation}
              meta={metaLine(spouse)}
              photoUrl={spouse.photoPath ? photoUrls.get(spouse.photoPath) : undefined}
              to={`/clans/${clanId}/people/${spouse.id}`}
              actions={actions}
            />
          ))}
          {ghosts.map((ghost) => (
            <FolderPersonRow
              key={ghost.key}
              person={ghost.spouse}
              spouse
              generation={person.generation}
              meta={metaLine(ghost.spouse)}
              ghostClan={ghost.peerClanName}
            />
          ))}
        </div>
      </div>

      {open && (nodeQ.isLoading || nodeQ.data) && (
        <div className="folder-rail">
          {nodeQ.isLoading && (
            <p className="py-1 pl-9 text-xs text-muted-foreground">
              {t`Đang tải…`}
            </p>
          )}
          {nodeQ.data && (
            <ul>
              {/* Một cuộc hôn nhân: con nằm thẳng dưới, không thêm tầng. */}
              {nodeQ.data.directChildren.map((c) => (
                <PersonNode
                  key={c.id}
                  clanId={clanId}
                  source={source}
                  person={c}
                  depth={depth + 1}
                  branch
                />
              ))}

              {/* Hai cuộc trở lên: mỗi cuộc một nhóm. */}
              {nodeQ.data.groups.map((g) => (
                <li key={g.familyId} className="folder-branch folder-group">
                  {/* Đa thê: mỗi cuộc hôn nhân một nhóm, có ảnh vợ để
                      nhận ra ngay chứ không phải đọc tên rồi đoán. Con
                      của bà nào treo trên đường gióng mọc từ dấu ⚭ của
                      bà ấy. */}
                  <GroupHeader
                    clanId={clanId}
                    group={g}
                    personGender={person.gender}
                    generation={person.generation}
                  />
                  {g.children.length > 0 && (
                    <ul className="folder-rail">
                      {g.children.map((c) => (
                        <PersonNode
                          key={c.id}
                          clanId={clanId}
                          source={source}
                          person={c}
                          depth={depth + 1}
                          branch
                        />
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * Người chưa gắn vào cây.
 *
 * Trên production có 2.358/9.309 người không có cha mẹ. Nếu chỉ vẽ nhánh
 * từ thuỷ tổ thì một phần tư dòng họ biến mất khỏi màn hình và người
 * dùng tưởng mất dữ liệu — nên nhóm này luôn có mặt, kèm ô tìm kiếm vì
 * danh sách dài.
 */
function UnlinkedSection({
  clanId,
  source,
  count,
}: {
  clanId: string;
  source: TreeSource;
  count: number;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const listQ = useQuery({
    queryKey: ["folder-unlinked", clanId, source, q],
    queryFn: () => loadUnlinked(clanId, { search: q, limit: 50 }, source),
    enabled: open,
  });

  return (
    <div className="folder-unlinked">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="folder-unlinked-toggle"
      >
        <IconChevronDown
          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
            open ? "" : "-rotate-90"
          }`}
        />
        <IconUsers className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span>{t`Chưa gắn vào cây`} ({count})</span>
      </button>

      {open && (
        <div className="folder-unlinked-body">
          <FolderSearch
            label={t`Tìm người chưa gắn vào cây`}
            value={q}
            onChange={setQ}
            placeholder={t`Tìm trong danh sách này…`}
          />
          {listQ.isLoading && (
            <p className="text-xs text-muted-foreground">{t`Đang tải…`}</p>
          )}
          <ul className="folder-list">
            {(listQ.data ?? []).map((p) => (
              <PersonNode
                key={p.id}
                clanId={clanId}
                source={source}
                person={p}
                reserveArrow={(listQ.data ?? []).some((x) => x.hasChildren)}
              />
            ))}
          </ul>
          {listQ.data && listQ.data.length === 0 && (
            <p className="text-xs text-muted-foreground">
              {t`Không tìm thấy ai khớp.`}
            </p>
          )}
          {listQ.data && listQ.data.length >= 50 && (
            <p className="text-xs text-muted-foreground">
              {t`Chỉ hiện 50 người đầu — gõ tên để thu hẹp.`}
            </p>
          )}
          <p className="flex items-start gap-1.5 pt-1 text-[13px] text-muted-foreground">
            <IconUser className="mt-0.5 size-4 shrink-0" />
            {t`Những người này chưa có cha/mẹ trong gia phả nên chưa nối được vào nhánh nào.`}
          </p>
        </div>
      )}
    </div>
  );
}

/** Đầu nhóm của một cuộc hôn nhân (chỉ dùng khi người đó có 2+ vợ/chồng). */
function GroupHeader({
  clanId,
  group,
  personGender,
  generation,
}: {
  clanId: string;
  group: FolderGroup;
  personGender: "M" | "F";
  generation: number | null;
}) {
  const photoUrls = usePhotoUrls([group.spouse?.photoPath ?? null]);
  const spouse = group.spouse;
  const meta = spouse ? metaLine(spouse) : "";

  const actions = useContext(FolderActionsContext);
  const count = group.children.length;
  const childNote = count ? plural(count, { other: "# con" }) : t`chưa có con`;
  const name = groupLabel(group, personGender);

  return (
    <FolderPersonRow
      person={spouse}
      name={name}
      spouse
      group
      generation={generation}
      meta={[meta, childNote].filter(Boolean).join(" · ")}
      photoUrl={spouse?.photoPath ? photoUrls.get(spouse.photoPath) : undefined}
      to={spouse ? `/clans/${clanId}/people/${spouse.id}` : undefined}
      actions={actions}
    />
  );
}

function FolderSearch({
  label,
  value,
  onChange,
  placeholder,
  tools,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  tools?: ReactNode;
}) {
  return (
    <div className="folder-search">
      <SearchInput
        label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rightSlot={tools}
      />
    </div>
  );
}

function folderGeneration(generation: number | null) {
  return { "--folder-generation": generationColor(generation) ?? "transparent" } as CSSProperties;
}
