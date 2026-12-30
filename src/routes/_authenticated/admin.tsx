import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { ArrowLeft, LogOut, ShieldAlert } from "lucide-react";
import { z } from "zod";
import { AdminPage } from "@/components/pharmacy/admin";
import { EmptyState } from "@/components/pharmacy/empty-state";
import { useSignOut } from "@/hooks/use-auth";
import { getAdminAccess } from "@/lib/accounts.functions";
import { pageHead } from "@/lib/pharmacy";

const accessQuery = queryOptions({
  queryKey: ["admin", "access"],
  queryFn: () => getAdminAccess(),
});

const head = pageHead("لوحة الإدارة", "إدارة صيدلية الترياق الشافي.");

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: z.object({
    view: z.string().optional(),
    filter: z.string().optional(),
    q: z.string().optional(),
    sort: z.string().optional(),
  }),
  head: () => ({ meta: [...head.meta, { name: "robots", content: "noindex" }] }),
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({ ...accessQuery, revalidateIfStale: true }),
  component: AdminRoute,
  errorComponent: AdminError,
  notFoundComponent: () => <AdminMessage title="الصفحة غير موجودة" description="" />,
});

function AdminRoute() {
  const { data: access } = useSuspenseQuery(accessQuery);
  if (access.sections.length === 0) {
    return (
      <AdminMessage
        title="لا تملك صلاحية الوصول"
        description="لوحة الإدارة متاحة لموظفي الصيدلية المصرّح لهم فقط. إذا كنت من فريق العمل، اطلب من المدير منحك الدور المناسب."
      />
    );
  }
  return <AdminPage access={access} />;
}

function AdminError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <AdminMessage
      title="تعذر التحقق من الصلاحيات"
      description="حدث خطأ أثناء التحقق من حسابك. يرجى المحاولة مجدداً."
      onRetry={() => {
        void router.invalidate();
        reset();
      }}
    />
  );
}

function AdminMessage({
  title,
  description,
  onRetry,
}: {
  title: string;
  description: string;
  onRetry?: () => void;
}) {
  const signOut = useSignOut();
  return (
    <main className="container reset-main" data-testid="admin-denied">
      <section className="account-form-card">
        <EmptyState compact icon={ShieldAlert} title={title} description={description}>
          {onRetry ? (
            <button className="button button-primary" onClick={onRetry}>
              حاول مجدداً
            </button>
          ) : (
            <Link to="/" className="button button-primary">
              العودة إلى المتجر <ArrowLeft size={16} />
            </Link>
          )}
        </EmptyState>
        <button className="text-link" onClick={() => void signOut()}>
          <LogOut size={15} /> تسجيل الخروج
        </button>
      </section>
    </main>
  );
}
