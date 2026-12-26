import { useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { t } from "@lingui/core/macro";

import { IconLock, IconMail, IconX } from "@/components/icons";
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
  return <div className="auth-fields">{children}</div>;
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { id: string; label: string };
type CredentialsProps = Pick<FieldProps, "value" | "onChange">;

export function AuthField({ label, icon, note, ...props }: FieldProps & { icon: ReactNode; note?: string }) {
  const input = useRef<HTMLInputElement>(null);
  // Gán qua setter gốc rồi phát sự kiện input để onChange của React vẫn chạy.
  const clear = () => {
    const el = input.current;
    if (!el) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, "");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.focus();
  };
  return (
    <div className="auth-field">
      <label className="auth-field-label" htmlFor={props.id}>
        {props.required ? t`${label} (bắt buộc)` : label}
      </label>
      <span className="auth-field-control">
        {icon}
        <input ref={input} data-testid={`auth-${props.id}`} name={props.id} aria-describedby={note ? `${props.id}-note` : undefined} {...props} />
        {props.value !== undefined && props.value !== "" && (
          <button type="button" className="auth-field-clear" aria-label={t`Xoá ${label}`}
            onPointerDown={(e) => e.preventDefault()} onClick={clear}>
            <IconX />
          </button>
        )}
      </span>
      {note && <span id={`${props.id}-note`} className="auth-field-note">{note}</span>}
    </div>
  );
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

export function AuthPasswordField({ autoComplete, ...props }: FieldProps & {
  autoComplete: "current-password" | "new-password";
  note?: string;
}) {
  return (
    <AuthField {...props} icon={<IconLock />} type="password"
      autoComplete={autoComplete} required minLength={8} />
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
