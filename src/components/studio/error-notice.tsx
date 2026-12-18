import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { APP_ERRORS, type AppErrorCode } from "@/lib/errors";

interface ErrorNoticeProps {
  code: AppErrorCode;
  children?: ReactNode;
}

/** Friendly message for any AppErrorCode. Announced to screen readers when it appears. */
export function ErrorNotice({ code, children }: ErrorNoticeProps) {
  const { title, message } = APP_ERRORS[code];
  return (
    <div role="alert" className="rounded-xl border border-berry-400/40 bg-berry-500/10 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-berry-400" aria-hidden />
        <div className="flex-1">
          <p className="font-semibold">{title}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground sm:text-base">{message}</p>
          {children ? <div className="mt-4 flex flex-wrap gap-3">{children}</div> : null}
        </div>
      </div>
    </div>
  );
}
