import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import {
  Search,
  SlidersHorizontal,
  ArrowLeft,
  LockKeyhole,
  Clock3,
  X,
  PackageOpen,
} from "lucide-react";
import { categories, pageHead } from "@/lib/pharmacy";
import { EmptyState } from "@/components/pharmacy/empty-state";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getApprovedCatalog, getPublicCatalog } from "@/lib/flow.functions";
import type { ApprovedCatalogProduct } from "@/lib/flow";
import { useAuth } from "@/hooks/use-auth";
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
const priceFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 3 });
function StorePage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  // Visitors: always empty. Prices come only from the approved-customer call below.
  Route.useLoaderData();
  const { user, ready } = useAuth();
  const fetchApproved = useServerFn(getApprovedCatalog);
  const approved = useQuery({
    queryKey: ["approved-catalog", user?.id ?? null],
    queryFn: () => fetchApproved(),
    enabled: ready && !!user,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  const products: ApprovedCatalogProduct[] =
    user && approved.data?.status === "connected" ? approved.data.products : [];
  const category = categories.find((c) => c.id === search.category);
  const categoryOf = (product: ApprovedCatalogProduct) => {
    const value = product.category.toLowerCase();
    return categories.find((c) => c.id === value || c.name === product.category)?.id;
  };
  const term = (search.q ?? "").trim().toLowerCase();
  const visible = products
    .filter((p) => !category || categoryOf(p) === category.id)
    .filter((p) => !term || `${p.name} ${p.description}`.toLowerCase().includes(term));
  if (search.sort === "name") visible.sort((a, b) => a.name.localeCompare(b.name, "ar"));
  else if (search.sort !== "newest")
    visible.sort((a, b) => Number(b.featured) - Number(a.featured));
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
            جميع الأقسام <span>{products.length}</span>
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
              <span>
                {c.available ? products.filter((p) => categoryOf(p) === c.id).length : "قريباً"}
              </span>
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
            {visible.length} منتجات {search.q && <span> · نتائج البحث عن «{search.q}»</span>}
          </div>
          {visible.length > 0 ? (
            <div className="product-grid">
              {visible.map((product) => (
                <article key={product.id} className="product-card">
                  <div className="product-image">
                    {product.imageUrl ? (
                      <img src={product.imageUrl} alt="" loading="lazy" decoding="async" />
                    ) : (
                      <PackageOpen size={30} strokeWidth={1.4} />
                    )}
                  </div>
                  <h3>{product.name}</h3>
                  {product.description && <p>{product.description}</p>}
                  {product.price !== null && (
                    <div className="product-price">
                      <bdi>{priceFormat.format(product.price)}</bdi>
                      {product.priceUnit && <span>{product.priceUnit}</span>}
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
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
          )}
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
