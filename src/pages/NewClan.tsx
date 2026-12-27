import { useEffect, useId, useLayoutEffect, useRef, useState, type MutableRefObject } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { Breadcrumb } from "@/components/Breadcrumb";
import { useConfirm } from "@/components/ConfirmDialog";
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
  submitting?: MutableRefObject<boolean>;
}

/** Form tạo dòng họ — dùng cho trang /clans/new VÀ ngăn kéo phải (?panel=clan-new). */
export function NewClanForm({ onDone, onCancel, submitting }: NewClanFormProps) {
  const idPrefix = useId();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const localSubmitting = useRef(false);
  const pending = submitting ?? localSubmitting;
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      pending.current = false;
    };
  }, [pending]);

  // Cùng bộ ô với form Chỉnh sửa (ClanFormFields + BookMetaFields).
  const [values, setValues] = useState<ClanFormValues>(DEFAULT_CLAN_FORM);
  const [meta, setMeta] = useState<ClanBookTexts>(EMPTY_BOOK_TEXTS);

  // Ô chọn tự vẽ (viền avatar…) không phát sự kiện `input`: báo thay để ngăn kéo biết form đã sửa.
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (values !== DEFAULT_CLAN_FORM || meta !== EMPTY_BOOK_TEXTS)
      formRef.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [values, meta]);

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
      return { ...clan, name: values.name };
    },
    onSuccess: async (clan) => {
      await queryClient.invalidateQueries({
        predicate: (q) =>
          Array.isArray(q.queryKey) && q.queryKey[0] === "clans",
      });
      toast.success(t`Đã tạo dòng họ`, { description: clan.name });
      if (mounted.current) onDone(clan.id);
    },
    onSettled: () => {
      if (mounted.current) pending.current = false;
    },
    onError: (e) =>
      toast.error(t`Không tạo được`, { description: (e as Error).message }),
  });

  const cancel = async () => {
    if (pending.current) return;
    if (!submitting && (values !== DEFAULT_CLAN_FORM || meta !== EMPTY_BOOK_TEXTS)) {
      const confirmed = await confirm({
        title: t`Bạn có chắc muốn bỏ thay đổi chưa lưu?`,
        description: t`Những gì bạn vừa nhập sẽ mất.`,
        confirmLabel: t`Bỏ thay đổi`,
        cancelLabel: t`Tiếp tục nhập`,
        destructive: true,
      });
      if (!confirmed || !mounted.current || pending.current) return;
    }
    onCancel();
  };

  return (
    <form
      ref={formRef}
      onInvalidCapture={(e) => {
        const group = (e.target as HTMLElement).closest("details");
        if (group) group.open = true;
      }}
      onSubmit={(e) => {
        e.preventDefault();
        // Giữ trạng thái đã sửa của ngăn kéo nếu lần lưu thất bại.
        e.stopPropagation();
        if (user && !pending.current && values.name.trim()) {
          pending.current = true;
          mutation.mutate();
        }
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
        <Button size="sm" type="button" variant="outline" onClick={() => void cancel()} disabled={mutation.isPending}>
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
        <div className="hidden sm:block">
          <Breadcrumb
            items={[
              { label: t`Dòng họ`, to: "/clans" },
              { label: t`Tạo dòng họ mới` },
            ]}
          />
        </div>
        <p className="sr-only">{t`Đặt tên và vài thông tin cơ bản — tạo xong là dòng họ rỗng, sẵn sàng thêm Thuỷ tổ.`}</p>
        <NewClanForm
          onDone={(id) => navigate(`/clans/${id}`)}
          onCancel={() => navigate("/clans")}
        />
      </main>
    </div>
  );
}
