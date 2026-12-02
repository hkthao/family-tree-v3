import { t } from "@lingui/core/macro";
import { useState } from "react";
import { Link } from "react-router-dom";

import { AppHeader } from "@/components/AppHeader";
import { IconCopy, IconHelp } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePageTitle } from "@/hooks/usePageTitle";
import {
  fillAnswer,
  RELATIVE_SECTIONS,
  type Tone,
} from "@/lib/occasions/relativeQuestions";
import { cn } from "@/lib/utils";

/** Nội dung dùng chung: trang công khai /cau-hoi-ho-hang và tab "Câu hỏi họ hàng" trong mục Tết. Chọn câu hỏi hay gặp, chọn giọng đáp, sao chép; nội dung tĩnh, không AI. */
export function RelativeQuestionsBody({
  showSignup = true,
}: {
  showSignup?: boolean;
}) {
  const toast = useToast();
  const [goi, setGoi] = useState("cô");
  const [xung, setXung] = useState("cháu");
  const [tone, setTone] = useState<Tone>("polite");

  const tones: { id: Tone; label: string }[] = [
    { id: "polite", label: t`Lịch sự` },
    { id: "funny", label: t`Hài hước` },
    { id: "deflect", label: t`Dứt chủ đề` },
  ];

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t`Đã sao chép`);
    } catch {
      toast.error(t`Không sao chép được`);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="qh-goi">{t`Người hỏi (cô, chú, bác…)`}</Label>
          <Input
            id="qh-goi"
            value={goi}
            onChange={(e) => setGoi(e.target.value)}
            maxLength={20}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="qh-xung">{t`Mình xưng (cháu, con, em…)`}</Label>
          <Input
            id="qh-xung"
            value={xung}
            onChange={(e) => setXung(e.target.value)}
            maxLength={20}
          />
        </div>
        <div
          className="flex flex-wrap gap-2 sm:col-span-2"
          role="group"
          aria-label={t`Giọng trả lời`}
        >
          {tones.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={tone === x.id}
              onClick={() => setTone(x.id)}
              className={cn(
                "min-h-11 rounded-full border px-4 text-sm font-medium",
                tone === x.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card hover:border-primary",
              )}
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>

      {RELATIVE_SECTIONS.map((sec) => (
        <section key={sec.title} className="space-y-2">
          <h2 className="text-lg font-semibold">{sec.title}</h2>
          <ul className="space-y-2">
            {sec.items.map((it) => {
              const answer = fillAnswer(
                it.a[tone],
                goi || "cô",
                xung || "cháu",
              );
              return (
                <li
                  key={it.id}
                  className="flex items-start gap-3 rounded-lg border bg-card p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      “{fillAnswer(it.q, goi || "cô", xung || "cháu")}”
                    </p>
                    <p className="mt-2 text-muted-foreground">{answer}</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    className="shrink-0"
                    aria-label={t`Sao chép`}
                    title={t`Sao chép`}
                    onClick={() => copy(answer)}
                  >
                    <IconCopy className="h-4 w-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {showSignup && (
        <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
          {t`Muốn lưu gia phả, nhắc ngày giỗ và lên lịch Tết cho cả họ?`}{" "}
          <Link to="/signup" className="font-medium text-primary underline">
            {t`Tạo gia phả miễn phí`}
          </Link>
        </p>
      )}
    </div>
  );
}

/** /cau-hoi-ho-hang — trang công khai, không cần đăng nhập. */
export default function RelativeQuestions() {
  usePageTitle(
    t`Câu hỏi họ hàng dịp Tết`,
    t`Trả lời khéo những câu hỏi họ hàng hay hỏi dịp Tết: lịch sự, hài hước hoặc nhẹ nhàng chuyển chủ đề.`,
  );
  return (
    <div className="min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72">
      <AppHeader />
      <main className="container max-w-3xl space-y-5 px-4 py-6">
        <PageHeader
          icon={<IconHelp className="h-7 w-7" />}
          title={t`Câu hỏi họ hàng dịp Tết`}
          description={t`Chọn người hỏi, chọn giọng trả lời, bấm sao chép. Giọng nào cũng giữ lễ độ.`}
        />
        <RelativeQuestionsBody />
      </main>
    </div>
  );
}
