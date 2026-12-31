import type { ReactNode } from "react";

import { AppHeader } from "@/components/AppHeader";
import { PageHeader } from "@/components/PageHeader";

/** Khung cho một trang con của Tài khoản (mỗi mục trong menu tài khoản là một trang). */
export function AccountSubPage({ icon, title, description, children }: {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72">
      <AppHeader backTo="/account" />
      <main className="app-frame container max-w-4xl space-y-3 px-4 pb-4 lg:pb-6">
        <PageHeader icon={icon} title={title} description={description} />
        {children}
      </main>
    </div>
  );
}
