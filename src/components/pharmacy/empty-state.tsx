import { PackageOpen, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
export function EmptyState({
  title,
  description,
  icon: Icon = PackageOpen,
  children,
  compact = false,
}: {
  title: string;
  description: string;
  icon?: LucideIcon;
  children?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`empty-state ${compact ? "compact" : ""}`}>
      <div className="empty-icon">
        <Icon size={30} strokeWidth={1.4} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </div>
  );
}
