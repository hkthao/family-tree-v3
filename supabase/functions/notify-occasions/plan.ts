/** Phần thuần của notify-occasions (không đụng Deno / mạng) để test bằng vitest. */

/** Ngày hôm nay theo giờ Việt Nam (UTC+7), dạng yyyy-mm-dd. */
export function vnToday(now = new Date()): string {
  return new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
}
export function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export interface DueItem {
  planId: string;
  planTitle: string;
  clanId: string;
  title: string;
  time: string | null;
  userId: string;
}
export interface PushPlan {
  userId: string;
  clanId: string;
  planId: string;
  eventKey: string;
  title: string;
  body: string;
  url: string;
}

/** Gom việc đến hạn thành một thông báo cho mỗi (người, lịch). Thuần hàm để test. */
export function buildPushPlans(items: DueItem[], tomorrow: string, appBase: string): PushPlan[] {
  const by = new Map<string, DueItem[]>();
  for (const it of items) {
    const k = `${it.userId}:${it.planId}`;
    by.set(k, [...(by.get(k) ?? []), it]);
  }
  return [...by.values()].map((list) => {
    const first = list[0];
    const n = list.length;
    const names = list.slice(0, 2).map((x) => (x.time ? `${x.time} ${x.title}` : x.title));
    const rest = n > 2 ? ` và ${n - 2} việc khác` : "";
    return {
      userId: first.userId,
      clanId: first.clanId,
      planId: first.planId,
      eventKey: `occasion:${first.planId}:${tomorrow}`,
      title: n === 1 ? "Mai bạn có 1 việc dịp lễ" : `Mai bạn có ${n} việc dịp lễ`,
      body: `${names.join("; ")}${rest}`.slice(0, 90),
      url: `${appBase}/clans/${first.clanId}/dip-le?muc=lich`,
    };
  });
}

