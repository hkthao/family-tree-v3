import { Link } from "react-router-dom";

import { IconHelp } from "@/components/icons";
import { Button } from "@/components/ui/button";

export function ReplayLink({ to }: { to: string }) {
  return (
    <Button variant="outline" size="icon" asChild>
      <Link to={to} aria-label="Xem lại hướng dẫn" title="Xem lại hướng dẫn">
        <IconHelp className="size-5" aria-hidden="true" />
      </Link>
    </Button>
  );
}
