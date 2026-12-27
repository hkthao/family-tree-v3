import { useQuery } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Link } from "react-router-dom";

import {
  IconChevronDown,
  IconChevronsDown,
  IconChevronsUp,
  IconFemale,
  IconMale,
  IconSliders,
  IconTree,
  IconUser,
  IconUsers,
} from "@/components/icons";
import { TreeBackdrop } from "@/components/tree/TreeBackdrop";
import type { Backdrop } from "@/lib/tree/viewPrefs";
import { SearchInput } from "@/components/SearchInput";
import { LoadingState } from "@/components/LoadingState";
import { ErrorState } from "@/components/ErrorState";
import { PersonAvatar } from "@/components/PersonAvatar";
import { nameFontFamily, readNameFontId } from "@/lib/tree/nameFonts";
import { getSignedPhotoUrlMap, PHOTO_URL_STALE_MS } from "@/lib/photoUpload";
import { useAuth } from "@/hooks/useAuth";
import { getInlawGhostSpouses } from "@/lib/queries/person-links";
import {
  loadFolderNode,
  loadFolderRoots,
  loadFolderSearch,
  loadUnlinked,
} from "@/lib/queries/treeFolder";
import type { TreeSource } from "@/lib/queries/tree";
import {
  generationColor,
  groupLabel,
  visibleGhostSpouses,
  type FolderChild,
  type FolderGhostSpouse,
  type FolderGroup,
  type FolderSpouse,
  type GhostSpouseSource,
} from "@/lib/tree/folderModel";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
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

/**
 * Đường gióng nối cha mẹ xuống con, vẽ kiểu cây thư mục: một nét dọc mọc
 * từ giữa ô mũi tên (rộng 36px) của cha mẹ, mỗi người con một nét ngang
 * rẽ vào dòng của mình, và nét dọc DỪNG ở người con út.
 *
 * Trước đây thụt lề bằng padding trơn, nên qua ba bốn tầng là không còn
 * dò được ai là con ai — tệ nhất ở ca đa thê, nơi ảnh bà vợ và ảnh con
 * gần như thẳng hàng nhau.
 *
 * Nét vẽ bằng ::before/::after trên từng <li>, và các dòng cách nhau
 * bằng padding-top của <li> chứ không phải margin: margin nằm ngoài <li>
 * nên nét dọc sẽ đứt quãng giữa hai anh em.
 *
 * Điện thoại rút nét ngang còn 4px — tám chín đời thụt vào mà mỗi đời
 * tốn 25px thì tên không còn chỗ.
 */
const RAIL = "ml-[17px]";
const BRANCH_LINES =
  "relative pt-1 " +
  "before:absolute before:left-0 before:top-0 before:h-full before:border-l before:border-muted-foreground/40 " +
  "after:absolute after:left-0 after:border-t after:border-muted-foreground/40";
const BRANCH_SHORT = "pl-1 after:w-1 sm:pl-2 sm:after:w-2";
/**
 * Người KHÔNG có con thì không có mũi tên. Thay vì để trống ô 36px đó
 * ngay trong dòng (trông như thụt lề thừa), kéo dài nét ngang qua chỗ ấy
 * tới sát ảnh: ảnh vẫn thẳng cột với anh chị em có mũi tên, mà không còn
 * khoảng trống vô nghĩa. 32px = ô mũi tên 36 + khe 4 − đệm trái 8 của dòng.
 */
const BRANCH_LONG = "pl-9 after:w-9 sm:pl-10 sm:after:w-10";
/** Nét ngang rơi đúng tâm mũi tên của dòng người (4 + 6 + 18). */
const BRANCH_PERSON = "after:top-[28px] last:before:h-[28px]";
/** …và đúng tâm dấu ⚭ của đầu nhóm hôn nhân (dòng cao ~46px, canh giữa). */
const BRANCH_GROUP = `${BRANCH_LINES} ${BRANCH_SHORT} after:top-[27px] last:before:h-[27px]`;

/**
 * Ảnh có viền màu theo đời.
 *
 * Viền là một vòng đệm 2px quanh ảnh chứ không phải `border` trên ảnh:
 * người chưa ghi đời vẫn giữ nguyên vòng đệm (trong suốt), nên ảnh ở mọi
 * dòng to bằng nhau và tên không bị xô lệch.
 */
function RingAvatar({
  generation,
  ...avatar
}: { generation: number | null } & Parameters<typeof PersonAvatar>[0]) {
  return (
    <span
      className="inline-flex shrink-0 rounded-full p-[2px]"
      style={{ backgroundColor: generationColor(generation) ?? "transparent" }}
    >
      <PersonAvatar {...avatar} />
    </span>
  );
}

/**
 * Ký hiệu giới tính đứng ngay sau tên.
 *
 * Ảnh mặc định đã phân nam nữ, nhưng ai có ảnh thật thì mất dấu hiệu đó
 * — và tên đệm "Thị/Văn" không phải lúc nào cũng có. Kèm chữ ẩn cho
 * trình đọc màn hình, vì màu và hình thì họ không đọc được.
 */
function GenderIcon({ gender }: { gender: "M" | "F" }) {
  const Icon = gender === "M" ? IconMale : IconFemale;
  return (
    <>
      <Icon
        className={`ml-1 inline h-3.5 w-3.5 align-[-2px] ${
          gender === "M" ? "text-sky-500" : "text-pink-500"
        }`}
      />
      <span className="sr-only">{gender === "M" ? " (nam)" : t` (nữ)`}</span>
    </>
  );
}

/**
 * Dòng phụ dưới tên: huy hiệu đời + năm sinh–mất. LUÔN chiếm một dòng,
 * kể cả khi không có gì để ghi: người thiếu năm sinh mà mất luôn dòng
 * này thì thấp hơn hàng xóm, tên vợ chồng đứng cạnh nhau cao thấp lệch.
 *
 * Đời là HUY HIỆU tô màu chứ không phải chữ xám lẫn với năm sinh: đó là
 * thứ người ta dò đầu tiên khi lướt một cột dài.
 */
// Đọc lúc render (không chốt lúc import) để theo font vừa chọn ở cây.
const nameFontStack = () =>
  `${nameFontFamily(readNameFontId())}, "Noto Serif", Georgia, serif`;

function MetaLine({
  generation = null,
  text,
}: {
  generation?: number | null;
  text: string;
}) {
  const color = generationColor(generation);
  return (
    <span className="flex min-h-[18px] flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
      {color && (
        // Triện đỏ như cây 2D: khối vuông đỏ rượu, viền chỉ vàng, chỉ ghi số đời.
        <span
          title={t`Đời ${generation ?? "?"}`}
          aria-label={t`Đời ${generation ?? "?"}`}
          className="inline-flex min-w-[22px] justify-center whitespace-nowrap rounded-[3px] bg-[#7A2E2E] px-1 text-xs font-bold leading-[16px] text-white ring-1 ring-inset ring-[#F2D68A]/75"
          style={{ fontFamily: nameFontStack() }}
        >
          {generation}
        </span>
      )}
      {text}
    </span>
  );
}

/**
 * Nền nhạt theo màu đời cho cả dòng — anh em một đời thành một dải cùng
 * tông, con cháu bên dưới đổi tông, nên dòng nào ra dòng nấy dù không kẻ
 * vạch ngăn. Chưa ghi đời thì dùng nền xám chung.
 */
function rowTint(generation: number | null): CSSProperties | undefined {
  const color = generationColor(generation);
  return color
    ? { backgroundColor: `color-mix(in srgb, ${color} 10%, transparent)` }
    : undefined;
}

/** Năm sinh–mất. Tách hàm vì dùng ở cả người lẫn vợ/chồng. */
function metaLine(p: {
  birthYear: number | null;
  deathYear: number | null;
  isLiving: boolean;
}): string {
  if (!p.birthYear && !p.deathYear) return "";
  return `${p.birthYear ?? "?"}–${p.deathYear ?? (p.isLiving ? "nay" : "?")}`;
}

/**
 * "Mở rộng / Thu gọn tất cả": mỗi lần bấm tăng `tick`; mỗi nút nghe tick đổi
 * rồi tự mở/đóng. Cây tải theo nhánh nên "tất cả" có chặn độ sâu — mở hết
 * một dòng họ chín nghìn người là chín nghìn lượt truy vấn.
 */
const EXPAND_ALL_DEPTH = 6;
const ExpandCtx = createContext<{
  mode: "expand" | "collapse" | null;
  tick: number;
}>({
  mode: null,
  tick: 0,
});

/** "Xem riêng nhánh": null khi không có chỗ để chuyển (ví dụ danh sách chưa gắn vào cây). */
const FocusCtx = createContext<{
  focusId: string | null;
  onFocus: ((p: FolderChild) => void) | null;
}>({ focusId: null, onFocus: null });

export function TreeFolderView({
  clanId,
  source,
  onOptions,
  actions,
  backdrop = "none",
  canAdd = false,
}: {
  /** Người xem được thêm người: dòng họ trống thì hiện link thêm Thuỷ tổ. */
  canAdd?: boolean;
  clanId: string;
  source: TreeSource;
  /** Nền chọn ở Tuỳ chọn cây, dùng chung với cây 2D. */
  backdrop?: Backdrop;
  /** Nút Tuỳ chọn đặt trong ô tìm (cùng kiểu ô chọn người ở các tab khác). */
  onOptions?: () => void;
  /** Hàng nút bên cạnh ô tìm (Phòng ký ức, Xuất sổ, Chia sẻ…). */
  actions?: React.ReactNode;
}) {
  const { user } = useAuth();

  // Ô tìm giữ giá trị gõ tức thời; chỉ giá trị đã chờ 300ms mới đem đi
  // hỏi máy chủ — không thì mỗi phím một lượt truy vấn.
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const h = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(h);
  }, [search]);

  // Nhánh đang xem riêng: chỉ vẽ người này và con cháu. Cây đầy đủ được GIẤU
  // chứ không gỡ, để quay lại vẫn giữ nguyên các nhánh đã bung.
  const [focus, setFocus] = useState<FolderChild | null>(null);
  const focusCtx = useMemo(
    () => ({
      focusId: focus?.id ?? null,
      onFocus: (p: FolderChild) => {
        setSearch("");
        setFocus(p);
      },
    }),
    [focus],
  );
  const [expand, setExpand] = useState<{
    mode: "expand" | "collapse" | null;
    tick: number;
  }>({
    mode: null,
    tick: 0,
  });
  const bump = (mode: "expand" | "collapse") =>
    setExpand((e) => ({ mode, tick: e.tick + 1 }));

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
  const searching = debounced.trim().length > 0;

  return (
    <GhostSpouseContext.Provider value={ghostsByPerson}>
      <ExpandCtx.Provider value={expand}>
        <FocusCtx.Provider value={focusCtx}>
          <div className="print-hide mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-2 sm:flex-1">
              <div className="min-w-0 flex-1">
                <SearchInput
                  label={t`Tìm người trong cây`}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t`Tìm người theo tên…`}
                  rightSlot={
                    <div className="flex items-center">
                      {!searching &&
                        (focus || roots.some((r) => r.hasChildren)) && (
                          <>
                            <button
                              type="button"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-soft"
                              onClick={() => bump("expand")}
                              aria-label={t`Mở rộng tất cả`}
                              title={t`Mở rộng tất cả (tới ${EXPAND_ALL_DEPTH} đời; sâu hơn thì bấm mũi tên từng người)`}
                            >
                              <IconChevronsDown className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-soft"
                              onClick={() => bump("collapse")}
                              aria-label={t`Thu gọn tất cả`}
                              title={t`Thu gọn tất cả`}
                            >
                              <IconChevronsUp className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      {onOptions && (
                        <button
                          type="button"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-soft"
                          onClick={onOptions}
                          aria-haspopup="dialog"
                          aria-label={t`Tuỳ chọn`}
                          title={t`Tuỳ chọn`}
                        >
                          <IconSliders className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  }
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 max-sm:hidden">
              {actions}
            </div>
          </div>
          <div
            className="relative isolate min-h-[440px] overflow-x-auto rounded-[24px] border border-border p-2 sm:p-3"
            style={{ fontFamily: nameFontStack() }}
          >
            {/* Lớp nền nằm dưới danh sách (z âm trong khung `isolate`). */}
            <div className="absolute inset-0 -z-10">
              <TreeBackdrop backdrop={backdrop} />
            </div>
            {focus && !searching && (
              <div className="mb-2 flex items-center gap-2 px-1 text-sm text-muted-foreground">
                <IconTree className="h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate">
                  {t`Nhánh`}{" "}
                  <strong className="text-foreground">{focus.name}</strong>{" "}
                  {t`trở xuống`}
                </span>
                <button
                  type="button"
                  onClick={() => setFocus(null)}
                  className="shrink-0 font-medium text-primary hover:underline"
                >
                  {t`Xem cả cây`}
                </button>
              </div>
            )}
            {focus && !searching && (
              <ul className="min-w-[640px] space-y-1 sm:min-w-0">
                <PersonNode
                  key={focus.id}
                  clanId={clanId}
                  source={source}
                  person={focus}
                  reserveArrow={focus.hasChildren}
                  defaultOpen
                />
              </ul>
            )}
            {searching && (
              <SearchResults
                clanId={clanId}
                source={source}
                q={debounced.trim()}
              />
            )}

            {/* Đang tìm thì GIẤU cây chứ không gỡ ra: gỡ là mất sạch những
          nhánh người dùng đã bung, xoá ô tìm xong phải mở lại từ đầu. */}
            <div className={searching || focus ? "hidden" : undefined}>
              {roots.length === 0 && orphanCount === 0 && (
                <div className="flex min-h-[410px] flex-col items-center justify-center gap-2 p-4 text-center text-sm text-muted-foreground">
                  <p>{t`Dòng họ chưa có ai.`}</p>
                  {canAdd && (
                    <Link
                      to={`/clans/${clanId}/people/new`}
                      className="font-medium text-primary underline underline-offset-4"
                    >
                      {t`Thêm Thuỷ tổ để bắt đầu`}
                    </Link>
                  )}
                </div>
              )}
              <ul className="min-w-[640px] space-y-1 sm:min-w-0">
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
        </FocusCtx.Provider>
      </ExpandCtx.Provider>
    </GhostSpouseContext.Provider>
  );
}

/** Kết quả tìm theo tên — mỗi người vẫn bung được con cháu ngay tại chỗ. */
function SearchResults({
  clanId,
  source,
  q,
}: {
  clanId: string;
  source: TreeSource;
  q: string;
}) {
  const LIMIT = 30;
  const hitsQ = useQuery({
    queryKey: ["folder-search", clanId, source, q],
    queryFn: () => loadFolderSearch(clanId, q, source, undefined, LIMIT),
  });

  if (hitsQ.isLoading)
    return <p className="p-2 text-xs text-muted-foreground">{t`Đang tìm…`}</p>;
  if (hitsQ.error)
    return <ErrorState error={hitsQ.error} onRetry={() => hitsQ.refetch()} />;

  const hits = hitsQ.data ?? [];
  if (hits.length === 0) {
    return (
      <p className="p-2 text-sm text-muted-foreground">
        {t`Không tìm thấy ai tên “${q}”.`}
      </p>
    );
  }
  return (
    <>
      <ul className="space-y-1">
        {hits.map((h) => (
          <PersonNode
            key={h.person.id}
            clanId={clanId}
            source={source}
            person={h.person}
            reserveArrow={hits.some((x) => x.person.hasChildren)}
            note={
              h.parentNames.length > 0
                ? t`con của ${h.parentNames.join(" & ")}`
                : undefined
            }
          />
        ))}
      </ul>
      {hits.length >= LIMIT && (
        <p className="p-2 text-xs text-muted-foreground">
          {t`Chỉ hiện ${LIMIT} người đầu — gõ thêm chữ để thu hẹp.`}
        </p>
      )}
    </>
  );
}

/** Một người + phần bung ra bên dưới. */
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

  return (
    <li
      className={
        branch
          ? `${BRANCH_LINES} ${BRANCH_PERSON} ${
              person.hasChildren ? BRANCH_SHORT : BRANCH_LONG
            }`
          : undefined
      }
    >
      <div
        className={`flex items-start gap-1 rounded-md pr-2 ${
          !person.hasChildren && (branch || !reserveArrow) ? "pl-2" : ""
        } hover:ring-1 hover:ring-border ${
          person.generation == null ? "bg-muted/40" : ""
        }`}
        style={rowTint(person.generation)}
      >
        {/* Mũi tên chỉ hiện khi CÓ con — biết trước nhờ cờ hasChildren,
            không phải tải thử rồi mới biết. */}
        {person.hasChildren ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? t`Thu gọn ${person.name}` : t`Mở ${person.name}`}
            className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
          >
            <IconChevronDown
              className={`h-4 w-4 transition-transform ${open ? "" : "-rotate-90"}`}
            />
          </button>
        ) : (
          // Trong cây thì nét nối đã lấp chỗ này; ở danh sách phẳng chỉ
          // giữ ô trống khi có người khác trong danh sách bung được.
          !branch &&
          reserveArrow && (
            <span className="inline-block h-9 w-9 shrink-0" aria-hidden />
          )
        )}

        {/* MỘT NODE = vợ chồng đứng cùng dòng, thông tin đời/năm xuống
            dòng dưới. Nhét tất cả vào một dòng thì ở màn hẹp tên bị cắt
            cụt — mà tên mới là thứ người ta dò. */}
        {/* Điện thoại: vợ chồng XUỐNG DÒNG, mỗi người một hàng. Máy
            tính: đứng cạnh nhau.

            Trước đây để `flex-wrap` cho tự xuống dòng, nhưng tên người
            Việt dài (bốn chữ là thường) nên ở màn hẹp nó rớt dòng lộn
            xộn — có khi dấu ⚭ nằm trơ một mình cuối dòng trên. Xếp cột
            hẳn ở mobile thì mỗi hàng là một người trọn vẹn. */}
        <div className="flex min-w-0 flex-1 flex-col gap-y-0.5 py-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3">
          <Link
            to={`/clans/${clanId}/people/${person.id}`}
            className="flex min-w-0 items-center gap-2"
          >
            <RingAvatar
              generation={person.generation}
              gender={person.gender}
              photoUrl={
                person.photoPath ? photoUrls.get(person.photoPath) : null
              }
              size={32}
            />
            <span className="min-w-0">
              {/* Cho XUỐNG DÒNG chứ không cắt cụt: tên bốn năm chữ là
                  thường ở gia phả Việt, mà "Nguyễn Hoàng Minh Quân Đại
                  Ng…" thì không tra được là ai. Mỗi người đã có hàng
                  riêng nên xuống dòng không làm lộn xộn. */}
              <span
                className="block break-words text-sm font-semibold"
                style={{ fontFamily: nameFontStack() }}
              >
                {person.name}
                <GenderIcon gender={person.gender} />
              </span>
              <MetaLine generation={person.generation} text={meta} />
            </span>
          </Link>

          {spouses.map((sp) => (
            <SpouseChip
              key={sp.id}
              clanId={clanId}
              spouse={sp}
              generation={person.generation}
              photoUrls={photoUrls}
            />
          ))}

          {ghosts.map((g) => (
            <SpouseChip
              key={g.key}
              clanId={clanId}
              ghost={g}
              generation={person.generation}
            />
          ))}
        </div>
        {person.hasChildren &&
          focusCtx.onFocus &&
          focusCtx.focusId !== person.id && (
            <button
              type="button"
              onClick={() => focusCtx.onFocus!(person)}
              aria-label={t`Xem riêng nhánh ${person.name}`}
              title={t`Xem riêng nhánh này trở xuống`}
              className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-soft hover:text-foreground"
            >
              <IconTree className="h-4 w-4" />
            </button>
          )}
      </div>

      {open && (nodeQ.isLoading || nodeQ.data) && (
        <div className={RAIL}>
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
                <li key={g.familyId} className={BRANCH_GROUP}>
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
                    <ul className={RAIL}>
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
 * Một người vợ/chồng đứng cạnh người trong họ.
 *
 * Hai dạng: người có sẵn trong dòng họ này (bấm mở được hồ sơ), hoặc dâu/rể
 * mà bản ghi nằm ở dòng họ thông gia — viền đứt + gắn tên họ bên kia, đúng
 * quy ước đang dùng ở cây 2D. Dạng thứ hai KHÔNG bấm được: ở dòng họ này
 * họ không có hồ sơ để mở, bấm vào chỉ dẫn tới trang lỗi.
 */
function SpouseChip({
  clanId,
  spouse,
  ghost,
  generation,
  photoUrls,
}: {
  clanId: string;
  spouse?: FolderSpouse;
  ghost?: FolderGhostSpouse;
  /** Đời của người bạn đời trong họ — vợ chồng ngang hàng nên chung màu. */
  generation: number | null;
  photoUrls?: Map<string, string>;
}) {
  const person = spouse ?? ghost!.spouse;
  const meta = metaLine(person);

  // Dấu ⚭ nằm TRONG cùng một khối với người vợ/chồng, để nó không bao
  // giờ bị rớt dòng đứng trơ một mình.
  const body = (
    <>
      <span className="shrink-0 text-muted-foreground" aria-hidden>
        ⚭
      </span>
      {/* Dâu/rể bên thông gia giữ viền đứt như cây 2D, không tô màu đời:
          viền đứt là dấu hiệu "hồ sơ nằm ở họ khác", đè màu lên là mất. */}
      <RingAvatar
        generation={ghost ? null : generation}
        gender={person.gender}
        photoUrl={
          person.photoPath ? (photoUrls?.get(person.photoPath) ?? null) : null
        }
        size={28}
        className={`opacity-90 ${
          ghost ? "border border-dashed border-accent" : ""
        }`}
      />
      <span className="min-w-0">
        <span className="block break-words text-sm">
          {person.name}
          <GenderIcon gender={person.gender} />
          {ghost && (
            <span className="ml-1.5 inline-block max-w-full break-words rounded bg-accent/15 px-1.5 py-0.5 text-xs font-medium text-accent">
              {ghost.peerClanName}
            </span>
          )}
        </span>
        <MetaLine text={meta} />
      </span>
    </>
  );

  const cls = "flex min-w-0 items-center gap-2 pl-1 sm:pl-0";
  return ghost ? (
    <span className={cls} title={t`Dâu/rể bên ${ghost.peerClanName}`}>
      {body}
    </span>
  ) : (
    <Link to={`/clans/${clanId}/people/${person.id}`} className={cls}>
      {body}
    </Link>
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
    <div className="mt-2 border-t pt-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex min-h-[44px] w-full items-center gap-2 rounded-md px-1 text-sm hover:bg-soft"
      >
        <IconChevronDown
          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
            open ? "" : "-rotate-90"
          }`}
        />
        <IconUsers className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="font-medium">{t`Chưa gắn vào cây`}</span>
        <span className="text-muted-foreground">({count})</span>
      </button>

      {open && (
        <div className="space-y-2 pl-6">
          <SearchInput
            label={t`Tìm người chưa gắn vào cây`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t`Tìm trong danh sách này…`}
          />
          {listQ.isLoading && (
            <p className="text-xs text-muted-foreground">{t`Đang tải…`}</p>
          )}
          <ul className="space-y-1">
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
          <p className="flex items-center gap-1.5 pt-1 text-xs text-muted-foreground">
            <IconUser className="h-3.5 w-3.5" />
            <Trans>
              <Trans>
                <Trans>
                  Những người này chưa có cha/mẹ trong gia phả nên chưa nối được
                  vào nhánh nào.
                </Trans>
              </Trans>
            </Trans>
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

  const label = (
    <span className="flex min-w-0 items-center gap-2">
      {spouse && (
        <RingAvatar
          generation={generation}
          gender={spouse.gender}
          photoUrl={spouse.photoPath ? photoUrls.get(spouse.photoPath) : null}
          size={26}
          className="opacity-90"
        />
      )}
      <span className="min-w-0">
        <span
          className={`block truncate text-sm ${
            group.spouseName ? "font-medium" : "italic text-muted-foreground"
          }`}
        >
          {groupLabel(group, personGender)}
          {spouse && <GenderIcon gender={spouse.gender} />}
        </span>
        <span className="block text-xs text-muted-foreground">
          {[
            meta,
            group.children.length > 0
              ? `${group.children.length} con`
              : t`chưa có con`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
    </span>
  );

  return (
    <div className="flex items-center gap-1 py-1">
      {/* Dấu ⚭ đứng đúng ô mũi tên của các dòng anh em, để đường gióng
          xuống đám con mọc ra từ chính nó. */}
      <span
        aria-hidden
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center text-muted-foreground"
      >
        ⚭
      </span>
      {spouse ? (
        <Link to={`/clans/${clanId}/people/${spouse.id}`} className="min-w-0">
          {label}
        </Link>
      ) : (
        label
      )}
    </div>
  );
}
