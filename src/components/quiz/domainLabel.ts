import { t } from "@lingui/core/macro";

import type { QuizDomain } from "@/lib/quiz/generate";

export function domainLabel(d: QuizDomain): string {
  return {
    kin: t`Xưng hô`, people: t`Người và đời`, names: t`Tên tự, tên thuỵ`, life: t`Tiểu sử`, branch: t`Chi, phái`, gio: t`Ngày giỗ`,
    grave: t`Mộ phần`, heritage: t`Di sản`, honor: t`Bảng vàng`, history: t`Lịch sử, sự kiện`, book: t`Gia phả, từ đường`, culture: t`Văn hoá`,
  }[d];
}
