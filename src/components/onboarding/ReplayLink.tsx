import { IconHelp } from "@/components/icons";
import { Button } from "@/components/ui/button";

export function ReplayLink({
  start,
  iconOnly = false,
}: {
  start: () => void;
  iconOnly?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size={iconOnly ? "icon" : "default"}
      onClick={start}
      aria-label="Xem lại hướng dẫn"
      title="Xem lại hướng dẫn"
    >
      <IconHelp className="size-5" aria-hidden="true" />
      {!iconOnly && "Xem lại hướng dẫn"}
    </Button>
  );
}
