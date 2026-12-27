import { type ButtonHTMLAttributes, type ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { t } from "@lingui/core/macro";

import { FormSection } from "@/components/form/FormSection";
import { TextField, type TextFieldProps } from "@/components/form/TextField";
import { IconLock, IconMail } from "@/components/icons";
import { GoogleGlyph } from "./GoogleGlyph";

export function AuthButton({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" }) {
  return <button type={type} className={`auth-button auth-button--${variant} ${className}`} {...props} />;
}

export function AuthButtonLink({ className = "", ...props }: LinkProps) {
  return <Link className={`auth-button auth-button--secondary ${className}`} {...props} />;
}

export function AuthGoogleButton({ busy, disabled, onClick, variant }: {
  busy: boolean;
  disabled?: boolean;
  onClick: () => void;
  variant: "primary" | "secondary";
}) {
  return (
    <AuthButton className="auth-google" variant={variant} onClick={onClick} disabled={busy || disabled}>
      <span className="auth-google-mark"><GoogleGlyph /></span>
      {busy ? t`Đang chuyển tới Google…` : t`Tiếp tục với Google`}
    </AuthButton>
  );
}

export function AuthLink({ className = "", ...props }: LinkProps) {
  return <Link className={`auth-link ${className}`} {...props} />;
}

export function AuthLinkButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className="auth-link" {...props} />;
}

export function AuthLoginLink({ to = "/login" }: { to?: string }) {
  return <AuthLink to={to}>{t`Đăng nhập`}</AuthLink>;
}

export function AuthFields({ children }: { children: ReactNode }) {
  return <FormSection variant="auth">{children}</FormSection>;
}

type FieldProps = TextFieldProps;
type CredentialsProps = Pick<FieldProps, "value" | "onChange">;

/** Ô nhập của các màn đăng nhập: TextField chung, giữ tên và test id `auth-<id>`. */
export function AuthField(props: FieldProps) {
  return <TextField markRequired data-testid={`auth-${props.id}`} name={props.id} {...props} />;
}

export function AuthEmailField({ placeholder = "ban@example.com", autoComplete = "email", ...props }: CredentialsProps & {
  placeholder?: string;
  autoComplete?: "email" | "username";
  autoFocus?: boolean;
}) {
  return (
    <AuthField {...props} id="email" label={t`Email`} icon={<IconMail />}
      placeholder={placeholder} type="email" autoComplete={autoComplete} required />
  );
}

export function AuthPasswordField({ autoComplete, minLength = 8, ...props }: Omit<FieldProps, "type" | "icon"> & {
  autoComplete: "current-password" | "new-password";
}) {
  return (
    <AuthField {...props} icon={<IconLock />} type="password"
      autoComplete={autoComplete} required minLength={minLength} />
  );
}

export function AuthNotice({ kind = "info", children }: {
  kind?: "info" | "error" | "success";
  children: ReactNode;
}) {
  return (
    <div data-testid={`auth-notice-${kind}`} className={`auth-notice auth-notice--${kind}`} role={kind === "error" ? "alert" : "status"}>
      {kind === "error" && <strong>{t`Chưa được.`}{" "}</strong>}
      {kind === "success" && <strong>{t`Xong.`}{" "}</strong>}
      {children}
    </div>
  );
}

export function AuthDivider({ children }: { children: ReactNode }) {
  return <div className="auth-divider">{children}</div>;
}
