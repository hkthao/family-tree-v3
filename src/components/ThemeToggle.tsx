import { ChoiceRow } from "@/components/form/ChoiceRow";
import { useEffect, useState } from "react";

import { getTheme, setTheme, subscribeTheme, type Theme } from "@/lib/theme";

import { t, msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
const OPTIONS: { value: Theme; label: string }[] = lazyMessages([
  { value: "system", label: msg`Theo máy` },
  { value: "light", label: msg`Sáng` },
  { value: "dark", label: msg`Tối` },
]) as unknown as { value: Theme; label: string }[];

/**
 * Radio group for the colour theme: hệ thống / sáng / tối. Used in
 * Account settings. Selection persists to localStorage via
 * lib/theme.ts and applies immediately (no save button).
 */
export function ThemeToggle() {
  const [theme, setLocalTheme] = useState<Theme>(() => getTheme());

  useEffect(() => subscribeTheme(setLocalTheme), []);

  return (
    <fieldset>
      <legend className="sr-only">{t`Giao diện`}</legend>
      <div className="field-group field-group--app">
        {OPTIONS.map((opt) => (
          <ChoiceRow
            key={opt.value}
            type="radio"
            name="theme"
            checked={theme === opt.value}
            onChange={() => setTheme(opt.value)}
            label={opt.label}
          />
        ))}
      </div>
    </fieldset>
  );
}
