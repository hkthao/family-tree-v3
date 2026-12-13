import type { ReactNode } from "react";

import { IconCheck } from "@/components/icons";
import { cn } from "@/lib/utils";

export interface Choice {
  value: string;
  label: string;
  description: string;
  icon: ReactNode;
}

export function ChoiceStep({
  choices,
  value,
  onChange,
  disabled,
}: {
  choices: readonly Choice[];
  value?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      {choices.map((choice) => {
        const selected = choice.value === value;
        return (
          <button
            key={choice.value}
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => onChange(choice.value)}
            className={cn(
              "flex min-h-12 w-full items-center gap-3 rounded-xl border bg-card p-3 text-left text-base shadow-sm hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected && "border-primary bg-primary/10",
            )}
          >
            <span
              className="shrink-0 rounded-lg bg-primary/10 p-2 text-primary [&>svg]:size-5"
              aria-hidden="true"
            >
              {choice.icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{choice.label}</span>
              <span className="block text-muted-foreground">
                {choice.description}
              </span>
            </span>
            {selected && (
              <IconCheck
                className="size-5 shrink-0 text-primary"
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
