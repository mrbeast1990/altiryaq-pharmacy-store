import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { Search, SlidersHorizontal, ArrowLeft, LockKeyhole, Clock3, X } from "lucide-react";
import { categories, pageHead } from "@/lib/pharmacy";
import { EmptyState } from "@/components/pharmacy/empty-state";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { getPublicCatalog } from "@/lib/flow.functions";
export const Route = createFileRoute("/store")({
  validateSearch: z.object({
    q: z.string().optional(),
    category: z.string().optional(),
    sort: z.string().optional(),
  }),
  loader: () => getPublicCatalog(),
  head: () => pageHead("المتجر", "تصفح أقسام العناية في صيدلية الترياق الشافي."),
  component: StorePage,
});
function StorePage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const catalog = Route.useLoaderData();
  const category = categories.find((c) => c.id === search.category);
  const coming = category && !category.available;
  return (
    <main className="container page-main">
      <div className="breadcrumbs">
        <Link to="/">الرئيسية</Link>
        <ArrowLeft size={12} />
        <span>المتجر</span>
        {category && (
          <>
            <ArrowLeft size={12} />
            <span>{category.name}</span>
          </>
        )}
      </div>
      <div className="page-heading">
        <span className="section-kicker">العناية التي تستحقها</span>
        <h1>{category?.name ?? "كل ما تحتاجه، في مكان واحد"}</h1>
        <p>
          {coming
            ? "نجهّز هذا القسم لتجربة عناية متكاملة. ترقّب افتتاحه قريباً."
            : "اكتشف أقسامنا واختيارات الصيدلية لصحتك وعنايتك اليومية."}
        </p>
      </div>
      <div className="store-layout">
        <aside className="store-filters">
          <h3>
            <SlidersHorizontal size={18} /> الأقسام
          </h3>
          <Link
            to="/store"
            search={{ ...(search.q ? { q: search.q } : {}) }}
            className={!category ? "selected" : ""}
          >
            جميع الأقسام <span>0</span>
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              to="/store"
              search={{ ...search, category: c.id }}
              className={category?.id === c.id ? "selected" : ""}
            >
              <c.icon size={17} />
              {c.name}
              <span>{c.available ? "0" : "قريباً"}</span>
            </Link>
          ))}
          <div className="filter-account">
            <LockKeyhole size={24} />
            <h4>أسعار خاصة بحسابك</h4>
            <p>سجّل حسابك ليتم مراجعته واعتماده من الصيدلية.</p>
            <Link to="/account" className="text-link">
              تسجيل الدخول <ArrowLeft size={14} />
            </Link>
          </div>
        </aside>
        <div className="store-results">
          <div className="store-toolbar">
            <div className="store-search">
              <Search size={19} />
              <input
                aria-label="البحث عن المنتجات"
                value={search.q ?? ""}
                placeholder="ابحث عن منتج..."
                onChange={(e) =>
                  void navigate({
                    search: { ...search, q: e.target.value || undefined },
                    replace: true,
                  })
                }
              />
              {search.q && (
                <button
                  className="icon-button"
                  aria-label="مسح البحث"
                  onClick={() => void navigate({ search: { ...search, q: undefined } })}
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <Select
              dir="rtl"
              value={search.sort ?? "recommended"}
              onValueChange={(sort) => void navigate({ search: { ...search, sort } })}
            >
              <SelectTrigger aria-label="ترتيب المنتجات" className="sort-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="recommended">المختارة أولاً</SelectItem>
                <SelectItem value="newest">الأحدث</SelectItem>
                <SelectItem value="name">الاسم</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="results-count">
            {catalog.products.length} منتجات{" "}
            {search.q && <span> · نتائج البحث عن «{search.q}»</span>}
          </div>
          <div className="store-empty">
            <EmptyState
              {...(coming ? { icon: Clock3 } : {})}
              title={
                coming
                  ? "هذا القسم قادم قريباً"
                  : search.q
                    ? "لا توجد نتائج للبحث"
                    : "نجهّز لك اختيارات تستحق الثقة"
              }
              description={
                coming
                  ? "نعمل على تجهيز هذا القسم. يمكنك استكشاف الأقسام الأخرى في الوقت الحالي."
                  : search.q
                    ? "لا توجد منتجات منشورة حالياً. جرّب تصفّح الأقسام أو عد لاحقاً."
                    : "لا توجد منتجات منشورة حالياً. ستظهر المنتجات بعد ربط Teryaq Flow ومراجعة الصيدلية للأسماء والأسعار."
              }
            >
              <Link to="/store" search={{}} className="button button-outline">
                عرض جميع الأقسام <ArrowLeft size={16} />
              </Link>
            </EmptyState>
          </div>
          <div className="inline-notice">
            <LockKeyhole size={18} />
            <p>
              الأسعار والطلبات متاحة فقط للعملاء المعتمدين. لا يتم عرض أي أسعار قبل اعتماد الحساب.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
