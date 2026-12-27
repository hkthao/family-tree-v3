import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { Breadcrumb } from "@/components/Breadcrumb";
import { AppHeader } from "@/components/AppHeader";
import { useToast } from "@/components/Toast";
import { IconCheck, IconX } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { useAuth } from "@/hooks/useAuth";
import { createClan } from "@/lib/queries/clans";
import {
  ClanBookGroup,
  ClanDisplayGroup,
  ClanMainGroup,
} from "@/components/ClanFormGroups";
import {
  DEFAULT_CLAN_FORM,
  clanFormToColumns,
  type ClanFormValues,
} from "@/components/ClanFormFields";
import {
  EMPTY_BOOK_TEXTS,
  cleanBookTexts,
  saveClanBookTexts,
  type ClanBookTexts,
} from "@/lib/queries/clan-book";

import { t } from "@lingui/core/macro";

import "./new-clan.css";

interface NewClanFormProps {
  /** Gọi sau khi tạo xong, nhận id dòng họ mới. */
  onDone: (clanId: string) => void;
  onCancel: () => void;
}

/** Form tạo dòng họ — dùng cho trang /clans/new VÀ ngăn kéo phải (?panel=clan-new). */
export function NewClanForm({ onDone, onCancel }: NewClanFormProps) {
  const idPrefix = useId();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();

  // Cùng bộ ô với form Chỉnh sửa (ClanFormFields + BookMetaFields).
  const [values, setValues] = useState<ClanFormValues>(DEFAULT_CLAN_FORM);
  const [meta, setMeta] = useState<ClanBookTexts>(EMPTY_BOOK_TEXTS);

  const mutation = useMutation({
    mutationFn: async () => {
      const clan = await createClan(clanFormToColumns(values), user!.id);
      // Thông tin biên soạn sổ gia phả: lỗi (vd chưa áp migration) không được
      // làm hỏng việc tạo dòng họ — sửa lại được ở trang Sổ gia phả.
      const clean = cleanBookTexts(meta);
      if (Object.values(clean).some(Boolean)) {
        try {
          await saveClanBookTexts(clan.id, clean);
        } catch (e) {
          toast.error(t`Chưa lưu được thông tin sổ gia phả`, {
            description: t`${(e as Error).message}. Dòng họ đã tạo; bạn nhập lại ở trang Thông tin & Sổ gia phả.`,
          });
        }
      }
      return clan;
    },
    onSuccess: async (clan) => {
      await queryClient.invalidateQueries({
        predicate: (q) =>
          Array.isArray(q.queryKey) && q.queryKey[0] === "clans",
      });
      toast.success(t`Đã tạo dòng họ`, { description: values.name });
      onDone(clan.id);
    },
    onError: (e) =>
      toast.error(t`Không tạo được`, { description: (e as Error).message }),
  });

  return (
    <form
      onInvalidCapture={(e) => {
        const group = (e.target as HTMLElement).closest("details");
        if (group) group.open = true;
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (user && !mutation.isPending && values.name.trim()) mutation.mutate();
      }}
      className="new-clan-form space-y-3"
    >
      <ClanMainGroup
        value={values}
        onChange={setValues}
        idPrefix={idPrefix}
        withVisibility
        grouped
        desc={t`Chỉ cần tên dòng họ là tạo được; các nhóm bên dưới điền sau cũng được.`}
      />
      <ClanBookGroup
        meta={meta}
        onChange={setMeta}
        clanName={values.name}
        grouped
        idPrefix={idPrefix}
      />
      <ClanDisplayGroup
        step={3}
        grouped
        value={values}
        onChange={setValues}
        desc={t`Có giá trị mặc định, đổi sau ở Cài đặt dòng họ.`}
      />

      {mutation.error && (
        <Alert variant="destructive">
          <AlertDescription>
            {(mutation.error as Error).message}
          </AlertDescription>
        </Alert>
      )}

      <FormActions className="new-clan-actions">
        <Button size="sm" type="button" variant="outline" onClick={onCancel}>
          <IconX className="h-4 w-4 mr-1.5" />
          {t`Hủy`}
        </Button>
        <Button
          size="sm"
          type="submit"
          variant="default"
          data-testid="clan-submit-button"
          disabled={!user || mutation.isPending || !values.name.trim()}
        >
          {mutation.isPending ? (
            t`Đang tạo…`
          ) : (
            <>
              <IconCheck className="h-4 w-4 mr-1.5" />
              {t`Tạo dòng họ`}
            </>
          )}
        </Button>
      </FormActions>
    </form>
  );
}

export default function NewClan() {
  const navigate = useNavigate();
  return (
    <div className="min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72">
      <AppHeader title={t`Tạo dòng họ`} />
      <main className="new-clan-page app-frame container max-w-4xl px-4 pb-4 pt-2" aria-label={t`Tạo dòng họ mới`}>
        <Breadcrumb
          items={[
            { label: t`Dòng họ`, to: "/clans" },
            { label: t`Tạo dòng họ mới` },
          ]}
        />
        <p className="sr-only">{t`Đặt tên và vài thông tin cơ bản — tạo xong là dòng họ rỗng, sẵn sàng thêm Thuỷ tổ.`}</p>
        <NewClanForm
          onDone={(id) => navigate(`/clans/${id}`)}
          onCancel={() => navigate("/clans")}
        />
      </main>
    </div>
  );
}
