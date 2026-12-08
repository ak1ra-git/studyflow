import { Sparkles } from "lucide-react";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";

interface BrandLogoProps {
  size?: "sm" | "lg";
  stacked?: boolean;
  showTagline?: boolean;
}

export function BrandLogo({
  size = "sm",
  stacked = false,
  showTagline = false,
}: BrandLogoProps) {
  const iconBoxSize = size === "lg" ? "h-12 w-12 rounded-2xl" : "h-9 w-9 rounded-xl";
  const iconSize = size === "lg" ? "h-6 w-6" : "h-4.5 w-4.5";
  const titleSize = size === "lg" ? "text-2xl" : "text-lg";

  return (
    <div
      className={`flex items-center ${
        stacked ? "flex-col text-center gap-2" : "gap-2.5"
      }`}
    >
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-primary to-accent text-white shadow-lg shadow-primary/25 ${iconBoxSize}`}
      >
        <Sparkles className={iconSize} />
      </div>
      <div className="min-w-0">
        <span
          className={`block font-display font-bold tracking-tight text-ink ${titleSize}`}
        >
          {APP_NAME}
        </span>
        {showTagline && (
          <span className="block text-[11px] font-medium tracking-wide text-ink-muted">
            {APP_TAGLINE}
          </span>
        )}
      </div>
    </div>
  );
}
