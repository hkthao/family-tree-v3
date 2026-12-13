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
import type { OnboardingFlow, StepInput } from "@/lib/onboarding/types";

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

const choices: Choice[] = [
  {
    value: "dong-ho",
    label: "Tôi đã có dòng họ trong app",
    description: "Thêm dòng họ của bạn vào cây chung.",
    icon: h(IconBuildings),
  },
  {
    value: "tim-nguoi",
    label: "Tìm người thân / cụ tổ",
    description: "Tìm một người theo tên.",
    icon: h(IconSearch),
  },
  {
    value: "ho-va-que",
    label: "Tìm theo họ và quê gốc",
    description: "Ví dụ họ Huỳnh, quê Quảng Nam.",
    icon: h(IconMapPin),
  },
  {
    value: "lich-su",
    label: "Chỉ muốn xem lịch sử",
    description: "Xem cây theo từng thời đại.",
    icon: h(IconBook),
  },
  {
    value: "gop-thong-tin",
    label: "Tôi muốn góp thông tin",
    description: "Bổ sung người có ghi chép rõ ràng.",
    icon: h(IconUserPlus),
  },
];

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
    return h("p", { role: "status" }, "Đang tải dòng họ của bạn…");
  if (clans.isError) {
    return h(
      Callout,
      { tone: "danger", className: "text-base" },
      "Chưa tải được danh sách. Bạn quay lại rồi mở bước này lần nữa nhé.",
    );
  }
  if (clans.data.length === 0) {
    return h(
      Callout,
      { tone: "info", className: "text-base" },
      "Bạn chưa có dòng họ công khai đang hiện cây. Bạn có thể bật cả hai trong phần Chia sẻ của dòng họ.",
    );
  }
  return h(
    Fragment,
    null,
    h(
      "p",
      { className: "mb-3 text-muted-foreground" },
      "Chỉ thêm được dòng họ công khai đang hiện cây. Người còn sống sẽ được giữ lại trong gia phả của bạn.",
    ),
    h(SelectStep, {
      label: "Dòng họ của bạn",
      value: textAnswer(answer),
      onChange: onAnswer,
      disabled,
      icon: h(IconBuildings),
      options: clans.data.map((clan) => ({
        value: clan.id,
        label: `${clan.name} (${clan.person_count ?? 0} người)`,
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
      h("span", null, "Họ"),
      h(Input, {
        value: value.surname,
        placeholder: "Ví dụ Huỳnh",
        icon: h(IconUser),
        onChange: (event) =>
          onAnswer({ ...value, surname: event.target.value }),
      }),
    ),
    h(
      "label",
      { className: "block space-y-2 font-medium" },
      h("span", null, "Quê gốc"),
      h(Input, {
        value: value.hometown,
        placeholder: "Ví dụ Quảng Nam",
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

export const communityOnboarding: OnboardingFlow<Answer, Context> = {
  id: "dai_gia_pha",
  version: 1,
  maxSteps: 2,
  steps: [
    {
      id: "muc-dich",
      title: "Bạn muốn làm gì hôm nay?",
      kind: "choice",
      waitingLabel: "Chọn một mục",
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
      title: "Chọn dòng họ của bạn",
      kind: "custom",
      waitingLabel: (context) =>
        context.mayWrite ? "Chọn dòng họ" : undefined,
      nextLabel: (context) =>
        context.signedIn ? "Thêm vào Đại gia phả" : "Đăng nhập",
      render: (input, context) => {
        if (!context.signedIn) {
          return h(LoginPrompt, {
            children: "Đăng nhập để chọn dòng họ bạn muốn thêm.",
          });
        }
        if (!context.mayWrite) {
          return h(
            Callout,
            { tone: "info", className: "text-base" },
            "Bạn cần có quyền thêm và đồng ý quy định của Đại gia phả. Hãy xem thông báo ở đầu trang.",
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
      title: "Bạn muốn tìm ai?",
      kind: "custom",
      waitingLabel: "Chọn một người",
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
      title: "Bạn biết họ và quê gốc nào?",
      body: "Danh bạ tìm theo từ khoá. Nếu bạn không thấy ai, hãy thử chỉ nhập họ hoặc một phần tên quê.",
      kind: "custom",
      waitingLabel: "Nhập họ hoặc quê",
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
      title: "Góp thông tin cho cây chung",
      kind: "info",
      nextLabel: (context) =>
        context.signedIn
          ? context.mayWrite
            ? "Mở nút Thêm"
            : "Về cây"
          : "Đăng nhập",
      render: (_input, context) =>
        h(InfoStep, {
          icon: h(IconUserPlus),
          children: h(
            Fragment,
            null,
            h(
              "p",
              null,
              "Chỉ thêm người có nguồn rõ ràng, ví dụ gia phả giấy, bia mộ hoặc lời kể của người thân.",
            ),
            h(
              "p",
              null,
              "Thông tin người còn sống chỉ người nhà có quyền mới xem được.",
            ),
            !context.signedIn &&
              h("p", null, "Đăng nhập để góp thông tin nhé."),
            context.signedIn &&
              !context.mayWrite &&
              h(
                "p",
                null,
                "Bạn cần có quyền thêm và đồng ý quy định ở đầu trang.",
              ),
          ),
        }),
      next: (_answer, context) => ({
        done: context.signedIn ? { to: "/dai-gia-pha?xem=cay&them=1" } : LOGIN,
      }),
    },
  ],
};
