import { lazyAs, lazyMessages } from "@/lib/i18n/lazy";
import { msg, t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import { createElement as h, Fragment } from "react";

import {
  IconBook,
  IconBuildings,
  IconLogIn,
  IconMapPin,
  IconSearch,
  IconUser,
  IconUserPlus,
} from "@/components/icons";
import {
  ChoiceStep,
  type Choice,
} from "@/components/onboarding/steps/ChoiceStep";
import { InfoStep } from "@/components/onboarding/steps/InfoStep";
import { PersonSearchStep } from "@/components/onboarding/steps/PersonSearchStep";
import { SelectStep } from "@/components/onboarding/steps/SelectStep";
import { Callout } from "@/components/ui/callout";
import { Input } from "@/components/ui/input";
import { COMMUNITY_ONBOARDING_PATH } from "@/lib/daiGiaPhaAccess";
import type { OnboardingFlow, Step, StepInput } from "@/lib/onboarding/types";

import { searchPeople } from "./api";
import { importableClansQuery } from "./queryOptions";

type PlaceAnswer = { surname: string; hometown: string };
type Answer = string | PlaceAnswer;

interface Context {
  ownerId?: string;
  signedIn: boolean;
  mayWrite: boolean;
  importClan: (id: string) => Promise<void>;
}

const LOGIN = {
  to: `/login?next=${encodeURIComponent(COMMUNITY_ONBOARDING_PATH)}`,
};

const choices: Choice[] = lazyMessages([
  {
    value: "dong-ho",
    label: msg`Tôi đã có dòng họ trong app`,
    description: msg`Thêm dòng họ của bạn vào cây chung.`,
    icon: h(IconBuildings),
  },
  {
    value: "tim-nguoi",
    label: msg`Tìm người thân / cụ tổ`,
    description: msg`Tìm một người theo tên.`,
    icon: h(IconSearch),
  },
  {
    value: "ho-va-que",
    label: msg`Tìm theo họ và quê gốc`,
    description: msg`Ví dụ họ Huỳnh, quê Quảng Nam.`,
    icon: h(IconMapPin),
  },
  {
    value: "lich-su",
    label: msg`Chỉ muốn xem lịch sử`,
    description: msg`Xem cây theo từng thời đại.`,
    icon: h(IconBook),
  },
  {
    value: "gop-thong-tin",
    label: msg`Tôi muốn góp thông tin`,
    description: msg`Bổ sung người có ghi chép rõ ràng.`,
    icon: h(IconUserPlus),
  },
]);

const textAnswer = (answer: Answer | undefined) =>
  typeof answer === "string" ? answer : "";

const placeAnswer = (answer: Answer | undefined) =>
  typeof answer === "object" ? answer : { surname: "", hometown: "" };

function LoginPrompt({ children }: { children: string }) {
  return h(InfoStep, { icon: h(IconLogIn), children: h("p", null, children) });
}

function ClanPicker({
  ownerId,
  answer,
  onAnswer,
  disabled,
}: StepInput<Answer> & {
  ownerId?: string;
}) {
  const clans = useQuery(importableClansQuery(ownerId));
  if (clans.isPending)
    return h("p", { role: "status" }, t`Đang tải dòng họ của bạn…`);
  if (clans.isError) {
    return h(
      Callout,
      { tone: "danger", className: "text-base" },
      t`Chưa tải được danh sách. Bạn quay lại rồi mở bước này lần nữa nhé.`,
    );
  }
  if (clans.data.length === 0) {
    return h(
      Callout,
      { tone: "info", className: "text-base" },
      t`Bạn chưa có dòng họ công khai đang hiện cây. Bạn có thể bật cả hai trong phần Chia sẻ của dòng họ.`,
    );
  }
  return h(
    Fragment,
    null,
    h(
      "p",
      { className: "mb-3 text-muted-foreground" },
      t`Bước này dùng lựa chọn trong Cài đặt dòng họ › Đại gia phả. Mặc định chỉ thêm người đã mất.`,
    ),
    h(SelectStep, {
      label: t`Dòng họ của bạn`,
      value: textAnswer(answer),
      onChange: onAnswer,
      disabled,
      icon: h(IconBuildings),
      options: clans.data.map((clan) => ({
        value: clan.id,
        label: t`${clan.name} (${clan.person_count ?? 0} người)`,
      })),
    }),
  );
}

function HometownFields({ answer, onAnswer }: StepInput<Answer>) {
  const value = placeAnswer(answer);
  return h(
    "div",
    { className: "space-y-3" },
    h(
      "label",
      { className: "block space-y-2 font-medium" },
      h("span", null, t`Họ`),
      h(Input, {
        value: value.surname,
        placeholder: t`Ví dụ Huỳnh`,
        icon: h(IconUser),
        onChange: (event) =>
          onAnswer({ ...value, surname: event.target.value }),
      }),
    ),
    h(
      "label",
      { className: "block space-y-2 font-medium" },
      h("span", null, t`Quê gốc`),
      h(Input, {
        value: value.hometown,
        placeholder: t`Ví dụ Quảng Nam`,
        icon: h(IconMapPin),
        onChange: (event) =>
          onAnswer({ ...value, hometown: event.target.value }),
      }),
    ),
  );
}

async function findPeople(query: string) {
  const { items } = await searchPeople({
    query,
    limit: 12,
    offset: 0,
    gender: "",
    sort: "ten",
  });
  return items.map((person) => ({
    id: person.id,
    label: person.full_name,
    description: [person.birth_year, person.birth_place]
      .filter(Boolean)
      .join(" · "),
  }));
}

type LocalizedStep = Omit<Step<Answer, Context>, "title" | "body" | "waitingLabel"> & {
  title: ReturnType<typeof msg>;
  body?: ReturnType<typeof msg>;
  waitingLabel?: ReturnType<typeof msg> | ((context: Context) => string | undefined);
};

export const communityOnboarding = lazyAs<OnboardingFlow<Answer, Context>>({
  id: "dai_gia_pha",
  version: 1,
  maxSteps: 2,
  steps: [
    {
      id: "muc-dich",
      title: msg`Bạn muốn làm gì hôm nay?`,
      kind: "choice",
      waitingLabel: msg`Chọn một mục`,
      render: ({ answer, onAnswer }) =>
        h(ChoiceStep, {
          choices,
          value: textAnswer(answer),
          onChange: onAnswer,
        }),
      next: (answer) =>
        answer === "lich-su"
          ? { done: { to: "/dai-gia-pha?xem=cay" } }
          : textAnswer(answer),
    },
    {
      id: "dong-ho",
      title: msg`Chọn dòng họ của bạn`,
      kind: "custom",
      waitingLabel: (context) =>
        context.mayWrite ? t`Chọn dòng họ` : undefined,
      nextLabel: (context) =>
        context.signedIn ? t`Thêm vào Đại gia phả` : t`Đăng nhập`,
      render: (input, context) => {
        if (!context.signedIn) {
          return h(LoginPrompt, {
            children: t`Đăng nhập để chọn dòng họ bạn muốn thêm.`,
          });
        }
        if (!context.mayWrite) {
          return h(
            Callout,
            { tone: "info", className: "text-base" },
            t`Bạn cần có quyền thêm và đồng ý quy định của Đại gia phả. Hãy xem thông báo ở đầu trang.`,
          );
        }
        return h(ClanPicker, { ...input, ownerId: context.ownerId });
      },
      canContinue: (answer, context) =>
        !context.signedIn || (context.mayWrite && !!textAnswer(answer)),
      next: (answer, context) =>
        !context.signedIn
          ? { done: LOGIN }
          : {
              done: async () => {
                await context.importClan(textAnswer(answer));
                return { to: "/dai-gia-pha?xem=nhanh" };
              },
            },
    },
    {
      id: "tim-nguoi",
      title: msg`Bạn muốn tìm ai?`,
      kind: "custom",
      waitingLabel: msg`Chọn một người`,
      render: ({ answer, onAnswer }) =>
        h(PersonSearchStep, {
          search: findPeople,
          value: textAnswer(answer),
          onChange: onAnswer,
        }),
      canContinue: (answer) => !!textAnswer(answer),
      next: (answer) => ({
        done: {
          to: `/dai-gia-pha?${new URLSearchParams({ xem: "cay", p: textAnswer(answer) })}`,
        },
      }),
    },
    {
      id: "ho-va-que",
      title: msg`Bạn biết họ và quê gốc nào?`,
      body: msg`Danh bạ tìm theo từ khoá. Nếu bạn không thấy ai, hãy thử chỉ nhập họ hoặc một phần tên quê.`,
      kind: "custom",
      waitingLabel: msg`Nhập họ hoặc quê`,
      render: (input) => h(HometownFields, input),
      canContinue: (answer) => {
        const { surname, hometown } = placeAnswer(answer);
        return !!(surname.trim() || hometown.trim());
      },
      next: (answer) => {
        const { surname, hometown } = placeAnswer(answer);
        const q = [surname.trim(), hometown.trim()].filter(Boolean).join(" ");
        return {
          done: {
            to: `/dai-gia-pha?${new URLSearchParams({ xem: "danhba", q })}`,
          },
        };
      },
    },
    {
      id: "gop-thong-tin",
      title: msg`Góp thông tin cho cây chung`,
      kind: "info",
      nextLabel: (context) =>
        context.signedIn
          ? context.mayWrite
            ? t`Mở nút Thêm`
            : t`Về cây`
          : t`Đăng nhập`,
      render: (_input, context) =>
        h(InfoStep, {
          icon: h(IconUserPlus),
          children: h(
            Fragment,
            null,
            h(
              "p",
              null,
              t`Chỉ thêm người có nguồn rõ ràng, ví dụ gia phả giấy, bia mộ hoặc lời kể của người thân.`,
            ),
            h(
              "p",
              null,
              t`Khi thêm từng người còn sống, hồ sơ chỉ hiển thị đầy đủ cho người tạo, người nhận hồ sơ và người điều hành.`,
            ),
            !context.signedIn &&
              h("p", null, t`Đăng nhập để góp thông tin nhé.`),
            context.signedIn &&
              !context.mayWrite &&
              h(
                "p",
                null,
                t`Bạn cần có quyền thêm và đồng ý quy định ở đầu trang.`,
              ),
          ),
        }),
      next: (_answer, context) => ({
        done: context.signedIn ? { to: "/dai-gia-pha?xem=cay&them=1" } : LOGIN,
      }),
    },
  ] satisfies LocalizedStep[],
});
