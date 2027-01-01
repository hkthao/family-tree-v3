import { t, plural } from "@lingui/core/macro";
import { useEffect, useId, useState } from "react";

import { IconCheck, IconSearch, IconUser } from "@/components/icons";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { cn } from "@/lib/utils";

export interface PersonSearchResult {
  id: string;
  label: string;
  description?: string;
}

export function PersonSearchStep({
  search,
  value,
  onChange,
}: {
  search: (query: string) => Promise<PersonSearchResult[]>;
  value?: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const [state, setState] = useState<{
    query: string;
    results?: PersonSearchResult[];
    error?: true;
  }>();
  const query = text.trim();
  useEffect(() => {
    if (!query) return;
    let current = true;
    const timer = window.setTimeout(async () => {
      try {
        const results = await search(query);
        if (current) setState({ query, results });
      } catch {
        if (current) setState({ query, error: true });
      }
    }, 250);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [query, search]);

  const settled = query && state?.query === query ? state : undefined;
  const results = settled?.results ?? [];
  return (
    <div className="space-y-3">
      <FormSection>
        <TextField
          id={id}
          label={t`Họ và tên`}
          icon={<IconSearch />}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            onChange("");
          }}
          placeholder={t`Gõ tên người bạn muốn tìm`}
        />
      </FormSection>
      <p role="status" className="text-base text-muted-foreground">
        {query &&
          (!settled
            ? t`Đang tìm…`
            : settled.error
              ? t`Chưa tìm được. Bạn thử tìm lại nhé.`
              : results.length === 0
                ? t`Không thấy tên này. Bạn thử gõ một phần tên nhé.`
                : plural(results.length, { other: "{0} kết quả" }))}
      </p>
      {results.length > 0 && (
        <ul className="divide-y rounded-xl border bg-card shadow-sm">
          {results.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                aria-pressed={value === person.id}
                onClick={() => onChange(person.id)}
                className={cn(
                  "flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left text-base hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  value === person.id && "bg-primary/10",
                )}
              >
                <IconUser
                  className="size-5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{person.label}</span>
                  {person.description && (
                    <span className="block text-muted-foreground">
                      {person.description}
                    </span>
                  )}
                </span>
                {value === person.id && (
                  <IconCheck
                    className="size-5 text-primary"
                    aria-hidden="true"
                  />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
