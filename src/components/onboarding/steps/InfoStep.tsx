import type { ReactNode } from "react";

export function InfoStep({
  children,
  icon,
  image,
}: {
  children: ReactNode;
  icon?: ReactNode;
  image?: { src: string; alt: string };
}) {
  return (
    <div className="space-y-3 text-base leading-relaxed">
      {icon && (
        <div className="text-primary [&>svg]:size-8" aria-hidden="true">
          {icon}
        </div>
      )}
      {image && <img className="max-w-full rounded-lg" {...image} />}
      {children}
    </div>
  );
}
