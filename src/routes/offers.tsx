import { createFileRoute, Link } from "@tanstack/react-router";
import { Gift, ArrowLeft } from "lucide-react";
import { pageHead } from "@/lib/pharmacy";
import { EmptyState } from "@/components/pharmacy/empty-state";
export const Route = createFileRoute("/offers")({
  head: () => pageHead("العروض", "ترقب عروض العناية المختارة من صيدلية الترياق الشافي."),
  component: OffersPage,
});
function OffersPage() {
  return (
    <main className="container page-main">
      <div className="breadcrumbs">
        <Link to="/">الرئيسية</Link>
        <ArrowLeft size={12} />
        <span>العروض</span>
      </div>
      <div className="page-heading">
        <span className="section-kicker">عناية أكثر، قيمة أفضل</span>
        <h1>عروضنا، من أجلك</h1>
        <p>اختيارات تهتم بصحتك وبروتين عنايتك.</p>
      </div>
      <div className="store-empty">
        <EmptyState
          icon={Gift}
          title="عروض جديدة في الطريق"
          description="لا توجد عروض منشورة حالياً. ستظهر العروض المعتمدة هنا عندما يصبح المتجر جاهزاً."
        >
          <Link to="/store" className="button button-primary">
            تصفّح المتجر <ArrowLeft size={16} />
          </Link>
        </EmptyState>
      </div>
    </main>
  );
}
