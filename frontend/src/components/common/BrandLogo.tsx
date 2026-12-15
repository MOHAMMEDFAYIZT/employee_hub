import { cn } from "@/lib/utils";

interface BrandLogoProps {
  variant?: "dark" | "light";
  className?: string;
}

export function BrandLogo({ variant = "dark", className }: BrandLogoProps) {
  const isDarkSurface = variant === "dark";

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
          isDarkSurface ? "bg-blue-600 text-white" : "bg-slate-900 text-white"
        )}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Top organizational node (head) */}
          <circle cx="12" cy="6.5" r="2.5" stroke="currentColor" strokeWidth="1.8" />
          {/* Organizational connector */}
          <path
            d="M12 9V12.5M12 12.5H6.5V15M12 12.5H17.5V15"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Team nodes */}
          <circle cx="6.5" cy="17.5" r="2" fill="currentColor" />
          <circle cx="12" cy="17.5" r="2" fill="currentColor" />
          <circle cx="17.5" cy="17.5" r="2" fill="currentColor" />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            "text-base font-semibold tracking-tight",
            isDarkSurface ? "text-white" : "text-slate-900"
          )}
        >
          EmployeeHub
        </span>
        <span
          className={cn(
            "mt-0.5 text-[11px] font-medium",
            isDarkSurface ? "text-slate-400" : "text-slate-500"
          )}
        >
          Admin Console
        </span>
      </div>
    </div>
  );
}
