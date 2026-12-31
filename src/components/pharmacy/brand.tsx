import { Link } from "@tanstack/react-router";
import { useSiteSettings } from "@/hooks/use-site-settings";
import { shortName } from "@/lib/settings";
export function Brand({ compact = false }: { compact?: boolean }) {
  const { nameAr, nameEn } = useSiteSettings();
  return (
    <Link
      to="/"
      className={`brand ${compact ? "brand-compact" : ""}`}
      aria-label={`${nameAr} — الرئيسية`}
    >
      <span className="brand-symbol">
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path d="M18 7h12v11h11v12H30v11H18V30H7V18h11V7Z" fill="currentColor" />
          <path
            d="M24 32c-8-6-9-12-2-16 6-3 10-1 11-5 3 13-4 20-9 21Z"
            fill="var(--primary-foreground)"
          />
          <path d="m22 28 7-11" stroke="var(--primary)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </span>
      <span>
        <strong>{shortName(nameAr)}</strong>
        <small>{nameEn.toUpperCase()}</small>
      </span>
    </Link>
  );
}
