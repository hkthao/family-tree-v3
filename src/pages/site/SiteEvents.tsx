import { t } from "@lingui/core/macro";
import { useCallback, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { EventsCalendar } from "@/components/EventsCalendar";
import { IconCalendar, IconLink, IconList } from "@/components/icons";
import { SiteDrawer } from "@/components/site/SiteDrawer";
import { kindLabel } from "@/components/UpcomingEventRow";
import { UpcomingEventList } from "@/components/UpcomingEventList";
import { Button } from "@/components/ui/button";
import { eventRef, foldVi } from "@/lib/eventDetail";
import { sitePagePath } from "@/lib/siteSections";
import type { UpcomingEvent } from "@/lib/upcomingEvents";

import { SitePageHead, SiteCrumbs, SitePager, SiteSearchInput } from "./SiteListParts";
import { SiteEventView, useSiteEvents } from "./SiteEventView";
import { useSite } from "./siteContext";

/** Sự kiện & giỗ: lịch tháng (chấm màu) hoặc danh sách — cùng bộ tính và bộ vẽ với màn Sự kiện trong app. */
export default function SiteEvents() {
  const { base } = useSite();
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [sp, setSp] = useSearchParams();
  const search = (sp.get("q") ?? "").trim();
  const kind = sp.get("kind") ?? "";
  const setSearch = useCallback(
    (v: string) => {
      const next = new URLSearchParams(sp);
      if (v.trim()) next.set("q", v);
      else next.delete("q");
      next.delete("page");
      setSp(next, { replace: true });
    },
    [sp, setSp],
  );
  const PER = 12;
  const page = Math.max(1, Number.parseInt(sp.get("page") ?? "1", 10) || 1);
  const setPage = (p: number) => {
    const next = new URLSearchParams(sp);
    if (p > 1) next.set("page", String(p));
    else next.delete("page");
    setSp(next, { replace: true });
  };
  const { upcoming: all, notes } = useSiteEvents();
  // Tìm không dấu theo tên, ghi chú phụ (đời…) và loại sự kiện.
  const upcoming = useMemo(() => {
    const term = foldVi(search);
    return all.filter((e) => (!kind || e.kind === kind) && (!term || foldVi([e.title, e.subtitle, kindLabel(e.kind), e.eventId ? notes.get(e.eventId) : ""].filter(Boolean).join(" ")).includes(term)));
  }, [all, notes, search, kind]);
  const pages = Math.max(1, Math.ceil(upcoming.length / PER));
  const safePage = Math.min(page, pages);
  const pageItems = upcoming.slice((safePage - 1) * PER, safePage * PER);
  const monthGroups = useMemo(() => {
    const groups = new Map<string, UpcomingEvent[]>();
    for (const event of pageItems) {
      const date = new Date(`${event.date}T12:00:00`);
      const key = new Intl.DateTimeFormat("vi-VN", { month: "long", year: "numeric" }).format(date);
      groups.set(key, [...(groups.get(key) ?? []), event]);
    }
    return [...groups.entries()];
  }, [pageItems]);
  // Ngăn kéo chi tiết: giữ sự kiện đang xem; bấm sự kiện khác thì đổi nội dung.
  const [open, setOpen] = useState<UpcomingEvent | null>(null);

  return (
    <div className="container max-w-6xl py-8 md:py-10">
      <SiteCrumbs items={[{ label: t`Sự kiện & giỗ` }]} />
      <SitePageHead
        title={t`Sự kiện & giỗ`}
        intro={t`Ngày giỗ và các dịp chung của dòng họ, tính theo âm lịch.`}
      />
      <SiteSearchInput value={search} onSearch={setSearch} label={t`Tìm sự kiện và ngày giỗ`} placeholder={t`Tìm theo tên người được giỗ hoặc tên sự kiện…`} />
      <div className="mb-5 flex gap-2">
        <Button
          size="sm"
          className="px-3 text-sm"
          variant={view === "calendar" ? "default" : "outline"}
          onClick={() => setView("calendar")}
        >
          <IconCalendar className="mr-1.5 h-4 w-4" />
          {t`Lịch`}
        </Button>
        <Button
          size="sm"
          className="px-3 text-sm"
          variant={view === "list" ? "default" : "outline"}
          onClick={() => setView("list")}
        >
          <IconList className="mr-1.5 h-4 w-4" />
          {t`Danh sách`}
        </Button>
      </div>
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label={t`Lọc theo loại sự kiện`}>
        {["", "anniversary", "birthday", "festival", "tomb_visit", "custom"].map((value) => (
          <button key={value || "all"} type="button" aria-pressed={kind === value} onClick={() => { const next = new URLSearchParams(sp); value ? next.set("kind", value) : next.delete("kind"); next.delete("page"); setSp(next, { replace: true }); }} className={`min-h-11 rounded-full border px-3 text-sm font-medium ${kind === value ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary"}`}>
            {value ? kindLabel(value as UpcomingEvent["kind"]) : t`Tất cả`}
          </button>
        ))}
      </div>
      {view === "calendar" ? (
        // Lịch tự có khung (thanh tháng + lưới ô): không bọc thêm card để khỏi lồng nhiều lớp viền.
        <div>
          <EventsCalendar events={upcoming} clanId="" readOnly allowWeekView onOpenDetail={setOpen} />
        </div>
      ) : upcoming.length === 0 ? (
        <p className="rounded-2xl border bg-card py-12 text-center text-muted-foreground">{search ? t`Không tìm thấy sự kiện nào khớp.` : t`Chưa có sự kiện hoặc ngày giỗ nào.`}</p>
      ) : (
        <>
          <div className="space-y-6">
            {monthGroups.map(([month, events]) => <section key={month} aria-label={month}><h2 className="mb-3 text-lg font-semibold">{month}</h2><UpcomingEventList events={events} clanId="" readOnly view="grid" onOpenDetail={setOpen} /></section>)}
          </div>
          <SitePager page={safePage} pages={pages} onPage={setPage} />
        </>
      )}
      {open && (
        <SiteDrawer
          title={t`Chi tiết sự kiện`}
          onClose={() => setOpen(null)}
          footer={
            <Button asChild size="sm">
              <Link to={sitePagePath(base, "events", eventRef(open))}>
                <IconLink className="mr-1.5 h-4 w-4" />
                {t`Mở trang riêng`}
              </Link>
            </Button>
          }
        >
          <SiteEventView ev={open} notes={open.eventId ? notes.get(open.eventId) : null} />
        </SiteDrawer>
      )}
    </div>
  );
}
