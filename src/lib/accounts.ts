// Client-safe account vocabulary shared by the storefront, the admin screens and server functions.
export const STAFF_ROLES = ["manager", "order_staff", "content_manager", "delivery"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const roleLabels: Record<StaffRole, string> = {
  manager: "مدير",
  order_staff: "موظف طلبات",
  content_manager: "مسؤول محتوى",
  delivery: "مندوب",
};

export const ADMIN_SECTIONS = [
  "overview",
  "orders",
  "customers",
  "catalog",
  "categories",
  "settings",
  "connection",
] as const;
export type AdminSection = (typeof ADMIN_SECTIONS)[number];

const roleSections: Record<StaffRole, readonly AdminSection[]> = {
  manager: ADMIN_SECTIONS,
  order_staff: ["overview", "orders"],
  content_manager: ["overview", "catalog", "categories"],
  delivery: ["overview", "orders"],
};

/** Admin sections a person may open. No staff role means no section at all. */
export function sectionsForRoles(roles: readonly StaffRole[]): AdminSection[] {
  return ADMIN_SECTIONS.filter((section) =>
    roles.some((role) => roleSections[role].includes(section)),
  );
}

export const CUSTOMER_STATUSES = ["pending", "approved", "rejected"] as const;
export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];

export const statusLabels: Record<CustomerStatus, string> = {
  pending: "بانتظار الاعتماد",
  approved: "معتمد",
  rejected: "مرفوض",
};

export type AdminAccess = { roles: StaffRole[]; sections: AdminSection[] };

export type CustomerRow = {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  status: CustomerStatus;
  createdAt: string;
  role: StaffRole | null;
};

export type CustomerList = {
  rows: CustomerRow[];
  total: number;
  counts: Record<CustomerStatus, number>;
};

export type AuditEntry = {
  id: string;
  action: string;
  actorName: string;
  targetName: string;
  details: Record<string, string>;
  createdAt: string;
};

/** Arabic sentence for one audit entry. */
export function describeAudit(entry: AuditEntry): string {
  const role = entry.details["role"];
  const roleName = role && role in roleLabels ? roleLabels[role as StaffRole] : "";
  const to = entry.details["to"];
  if (entry.action === "role_assigned") return `منح دور «${roleName}» إلى ${entry.targetName}`;
  if (entry.action === "role_removed") return `إزالة دور «${roleName}» من ${entry.targetName}`;
  if (entry.action === "customer_status_changed") {
    if (to === "approved") return `اعتماد حساب ${entry.targetName}`;
    if (to === "rejected") return `رفض حساب ${entry.targetName}`;
    return `إعادة حساب ${entry.targetName} إلى الانتظار`;
  }
  const product = entry.details["store_name"] ?? "";
  const revision = entry.details["revision"] ?? "";
  const catalog: Record<string, string> = {
    catalog_draft_created: "إنشاء مسودة منتج",
    catalog_draft_updated: "تعديل منتج",
    catalog_published: "نشر منتج",
    catalog_hidden: "إخفاء منتج",
  };
  const label = catalog[entry.action];
  if (label) return `${label} «${product}» (النسخة ${revision})`;
  return entry.action;
}

/** Arabic message for a sign-in service error. */
export function authErrorMessage(error: { code?: string | undefined; message?: string }): string {
  switch (error.code) {
    case "invalid_credentials":
      return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
    case "email_not_confirmed":
      return "يرجى تأكيد بريدك الإلكتروني أولاً عبر الرابط المرسل إليك.";
    case "user_already_exists":
    case "email_exists":
      return "هذا البريد الإلكتروني مسجّل بالفعل. جرّب تسجيل الدخول.";
    case "weak_password":
      return "كلمة المرور ضعيفة. اختر كلمة أقوى من 8 أحرف على الأقل.";
    case "same_password":
      return "كلمة المرور الجديدة يجب أن تختلف عن الحالية.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "محاولات كثيرة. يرجى الانتظار قليلاً ثم المحاولة مجدداً.";
    case "email_address_invalid":
    case "validation_failed":
      return "يرجى التحقق من البريد الإلكتروني المدخل.";
    case "signup_disabled":
      return "إنشاء الحسابات غير متاح حالياً.";
    default:
      return "تعذر إتمام العملية. يرجى المحاولة مجدداً.";
  }
}
