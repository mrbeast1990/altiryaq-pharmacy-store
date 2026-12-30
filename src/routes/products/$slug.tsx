import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { pageHead } from "@/lib/pharmacy";
import { EmptyState } from "@/components/pharmacy/empty-state";
export const Route = createFileRoute("/products/$slug")({
  head: () => ({
    ...pageHead("المنتج غير متاح", "لا توجد تفاصيل منتج منشور حالياً."),
    meta: [
      ...pageHead("المنتج غير متاح", "لا توجد تفاصيل منتج منشور حالياً.").meta,
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ProductPage,
});
function ProductPage() {
  return (
    <main className="container page-main">
      <EmptyState
        title="هذا المنتج غير متاح حالياً"
        description="لم يتم نشر منتجات في المتجر بعد. لا يمكن عرض التفاصيل أو الأسعار قبل الربط والاعتماد."
      >
        <Link to="/store" className="button button-primary">
          العودة إلى المتجر <ArrowLeft size={16} />
        </Link>
      </EmptyState>
    </main>
  );
}
