import type { ReactNode } from "react";
import { Navigate, useSearchParams } from "react-router-dom";

import { AuthEntering } from "@/components/auth/AuthEntering";
import { useAuth } from "@/hooks/useAuth";
import { safeNext } from "@/lib/safeNext";

/** Đăng nhập / Đăng ký chỉ dành cho khách: còn phiên (vd bấm từ trang giới thiệu sang) thì vào thẳng app. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  if (loading) return <AuthEntering />;
  if (user) return <Navigate to={safeNext(params.get("next")) ?? "/"} replace />;
  return <>{children}</>;
}
