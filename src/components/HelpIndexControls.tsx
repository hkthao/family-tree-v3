import { FilterGroup } from "@/components/form/FilterGroup";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { t } from "@lingui/core/macro";

import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { EmptyState } from "@/components/EmptyState";
import { IconBook, IconList, IconSearch } from "@/components/icons";
import { PageGuide } from "@/components/PageGuide";
import { PageHeader } from "@/components/PageHeader";
import { SearchInput } from "@/components/SearchInput";
import { RichSelect } from "@/components/ui/rich-select";
import { helpGuideTabs } from "@/lib/pageGuide/general";

export function HelpIndexControls({ mode, query, onQueryChange, children }: {
  mode: "docs" | "videos";
  query: string;
  onQueryChange: (value: string) => void;
  children?: ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <>
      <PageHeader
        icon={<IconBook className="size-7" />}
        title={t`Trợ giúp`}
        description={t`Tra cứu nhanh cách dùng app. Chọn chủ đề bên dưới, hoặc tìm theo từ khoá (gõ không dấu cũng được).`}
        helpLink={<PageGuide page="tro-giup" tab={mode} tabs={helpGuideTabs()} />}
      />
      <CollapsibleFilters
        title={t`Tuỳ chọn trợ giúp`}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm trợ giúp`}
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={t`Tìm theo từ khoá…`}
            rightSlot={toggle}
          />
        )}
      >
        {(close) => (
          <FilterGroup>
            <RichSelect
              variant="row"
              label={t`Loại hướng dẫn`}
              ariaLabel={t`Loại hướng dẫn`}
              icon={<IconList />}
              value={mode}
              onChange={(next) => {
                if (next === mode) return;
                close();
                navigate(next === "videos" ? "/huong-dan-video" : "/docs");
              }}
              options={[{ value: "docs", label: t`Bài viết` }, { value: "videos", label: t`Video` }]}
            />
            {children}
          </FilterGroup>
        )}
      </CollapsibleFilters>
    </>
  );
}

export function HelpNoResults({ query }: { query: string }) {
  const term = query.trim();
  return (
    <EmptyState
      icon={<IconSearch />}
      title={term ? t`Không có kết quả nào khớp` : t`Không có kết quả khớp bộ lọc`}
      query={term}
      description={t`Thử bỏ bớt từ khoá hoặc đổi bộ lọc.`}
    />
  );
}
