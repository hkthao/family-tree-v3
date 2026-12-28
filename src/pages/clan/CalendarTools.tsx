import { GoodDayFinder } from "@/components/calendar/GoodDayFinder";
import { useClanContext } from "@/hooks/useClanContext";

/** Tab "Tiện ích" của Lịch: tìm ngày đẹp và đổi ngày âm dương. */
export default function CalendarTools() {
  const { clan } = useClanContext();
  return <GoodDayFinder clanId={clan.id} />;
}
