import { useState, useEffect } from "react";
import { Link, getRouteApi } from "@tanstack/react-router";
import {
  LayoutDashboard,
  ShoppingBag,
  UsersRound,
  Package,
  Grid2X2,
  Settings2,
  Unplug,
  ArrowUpLeft,
  ArrowLeft,
  Bell,
  Search,
  ChevronLeft,
  Download,
  Plus,
  Menu,
  ShieldCheck,
  Info,
  Clock3,
  CircleCheck,
  ExternalLink,
  GripVertical,
  Save,
  Check,
  RefreshCw,
} from "lucide-react";
import { Brand } from "./brand";
import { EmptyState } from "./empty-state";
import { categories } from "@/lib/pharmacy";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
const route = getRouteApi("/admin");
const sections = [
  { id: "overview", label: "الرئيسية", icon: LayoutDashboard },
  { id: "orders", label: "الطلبات", icon: ShoppingBag },
  { id: "customers", label: "العملاء", icon: UsersRound },
  { id: "catalog", label: "كتالوج المتجر", icon: Package },
  { id: "categories", label: "الأقسام", icon: Grid2X2 },
  { id: "settings", label: "إعدادات المتجر", icon: Settings2 },
  { id: "connection", label: "حالة الربط", icon: Unplug },
];
export function AdminPage() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const view = sections.some((s) => s.id === search.view)
    ? (search.view ?? "overview")
    : "overview";
  const current = sections.find((s) => s.id === view);
  const [menu, setMenu] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const nav = (
    <>
      <Brand compact />
      <div className="admin-sidebar-label">إدارة الصيدلية</div>
      <nav aria-label="أقسام الإدارة">
        {sections.map((s) => (
          <Link
            key={s.id}
            to="/admin"
            search={{ view: s.id }}
            className={view === s.id ? "active" : ""}
            onClick={() => setMenu(false)}
          >
            <s.icon size={20} />
            <span>{s.label}</span>
            {s.id === "connection" && <span className="status-dot" />}
          </Link>
        ))}
      </nav>
      <div className="admin-sidebar-bottom">
        <div>
          <Unplug size={18} />
          <span>
            <strong>Teryaq Flow</strong>
            <small>غير متصل</small>
          </span>
        </div>
        <Link to="/" className="button button-outline">
          عرض المتجر <ExternalLink size={16} />
        </Link>
        <p>صيدلية الترياق الشافي</p>
      </div>
    </>
  );
  const tabs =
    view === "customers"
      ? [
          { value: "all", label: "الكل" },
          { value: "pending", label: "بانتظار الاعتماد" },
          { value: "approved", label: "معتمد" },
          { value: "rejected", label: "مرفوض" },
        ]
      : [
          { value: "all", label: "كل الطلبات" },
          { value: "new", label: "جديد" },
          { value: "processing", label: "قيد التجهيز" },
          { value: "completed", label: "مكتمل" },
        ];
  return (
    <div className="admin-app" data-testid={hydrated ? "admin-ready" : "admin-loading"}>
      <aside className="admin-sidebar">{nav}</aside>
      <div className="admin-body">
        <header className="admin-header">
          <div>
            <button
              className="icon-button admin-mobile-toggle"
              aria-label="فتح قائمة الإدارة"
              onClick={() => setMenu(true)}
            >
              <Menu size={22} />
            </button>
            <span>لوحة الإدارة</span>
            <ChevronLeft size={14} />
            <strong>{current?.label}</strong>
          </div>
          <div>
            <span className="admin-mode">
              <ShieldCheck size={14} /> معاينة الإدارة
            </span>
            <button
              className="icon-button"
              aria-label="عرض النشاط"
              onClick={() => void navigate({ search: { view: "overview" } })}
            >
              <Bell size={20} />
            </button>
            <span className="admin-avatar">ت</span>
          </div>
        </header>
        <main className="admin-content">
          <div className="admin-preview">
            <Info size={19} />
            <p>
              <strong>وضع المعاينة</strong> — هذه واجهة الإدارة فقط. الحسابات والطلبات والتعديلات
              غير متصلة، ولا تُحفظ أي تغييرات.
            </p>
          </div>
          <div className="admin-page-heading">
            <div>
              <h1>{view === "overview" ? "أهلاً بك في الترياق الشافي" : current?.label}</h1>
              <p>
                {view === "overview"
                  ? "نظرة واضحة على متجرك، وكل ما يحتاج اهتمامك."
                  : view === "connection"
                    ? "متابعة جاهزية الربط ومصدر بيانات المتجر."
                    : view === "settings"
                      ? "معلومات الصيدلية وإعدادات تجربة المتجر."
                      : `إدارة ${current?.label} بسهولة، من مكان واحد.`}
              </p>
            </div>
            {view === "overview" ? (
              <Link to="/" className="button button-outline">
                عرض المتجر <ArrowUpLeft size={16} />
              </Link>
            ) : view === "orders" || view === "customers" ? (
              <button className="button button-outline" disabled>
                <Download size={16} /> تصدير البيانات
              </button>
            ) : view === "catalog" || view === "categories" ? (
              <button className="button button-primary" disabled>
                <Plus size={16} /> {view === "catalog" ? "اختيار منتجات" : "إضافة قسم"}
              </button>
            ) : null}
          </div>
          {view === "overview" && (
            <>
              <div className="admin-stats">
                {[
                  { label: "الطلبات الجديدة", icon: ShoppingBag, detail: "لا توجد طلبات بعد" },
                  {
                    label: "بانتظار اعتماد الحساب",
                    icon: UsersRound,
                    detail: "لا توجد حسابات للمراجعة",
                  },
                  { label: "المنتجات المنشورة", icon: Package, detail: "بانتظار ربط الكتالوج" },
                  {
                    label: "الأقسام المتاحة",
                    icon: Grid2X2,
                    detail: "4 أقسام إضافية قريباً",
                    count: "3",
                  },
                ].map((s) => (
                  <div className="stat-card" key={s.label}>
                    <div>
                      <span>{s.label}</span>
                      <span className="stat-icon">
                        <s.icon size={20} />
                      </span>
                    </div>
                    <strong>{s.count ?? "0"}</strong>
                    <p>{s.detail}</p>
                  </div>
                ))}
              </div>
              <div className="admin-dashboard-grid">
                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <h2>أحدث الطلبات</h2>
                    <Link to="/admin" search={{ view: "orders" }}>
                      عرض الكل <ArrowLeft size={14} />
                    </Link>
                  </div>
                  <EmptyState
                    compact
                    icon={ShoppingBag}
                    title="لا توجد طلبات حتى الآن"
                    description="ستظهر الطلبات هنا عند تفعيل المتجر واستقبال أول طلب."
                  />
                </section>
                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <h2>حسابات بانتظار الاعتماد</h2>
                    <Link to="/admin" search={{ view: "customers" }}>
                      عرض الكل <ArrowLeft size={14} />
                    </Link>
                  </div>
                  <EmptyState
                    compact
                    icon={UsersRound}
                    title="لا توجد حسابات للمراجعة"
                    description="الحسابات الجديدة ستظهر هنا بعد تفعيل التسجيل."
                  />
                </section>
              </div>
              <div className="admin-dashboard-grid">
                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <h2>جاهزية المتجر</h2>
                    <span className="badge badge-warm">قيد التجهيز</span>
                  </div>
                  <div className="readiness-list">
                    <div>
                      <span>
                        <CircleCheck size={19} /> الواجهة والأقسام الأساسية
                      </span>
                      <span className="badge">جاهزة</span>
                    </div>
                    <div>
                      <span>
                        <Clock3 size={19} /> ربط Teryaq Flow
                      </span>
                      <Link to="/admin" search={{ view: "connection" }}>
                        غير متصل <ChevronLeft size={15} />
                      </Link>
                    </div>
                    <div>
                      <span>
                        <Clock3 size={19} /> تسجيل العملاء والصلاحيات
                      </span>
                      <span className="muted">غير متصل</span>
                    </div>
                    <div>
                      <span>
                        <Clock3 size={19} /> استقبال الطلبات
                      </span>
                      <span className="muted">غير مفعّل</span>
                    </div>
                  </div>
                </section>
                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <h2>النشاط الأخير</h2>
                  </div>
                  <EmptyState
                    compact
                    icon={Clock3}
                    title="لا يوجد نشاط مسجل"
                    description="سيظهر النشاط الفعلي للإدارة بعد تفعيل الربط."
                  />
                </section>
              </div>
              <div className="admin-connection-callout">
                <span className="empty-icon">
                  <Unplug size={26} />
                </span>
                <div>
                  <h3>متجرك ينتظر ربط Teryaq Flow</h3>
                  <p>بعد الربط، اختر المنتجات وراجع أسماءها وأسعارها قبل نشرها للعملاء.</p>
                </div>
                <Link to="/admin" search={{ view: "connection" }} className="button button-outline">
                  حالة الربط <ArrowLeft size={15} />
                </Link>
              </div>
            </>
          )}
          {(view === "orders" || view === "customers") && (
            <section className="admin-panel">
              <div className="admin-filter-tabs">
                {tabs.map((t) => (
                  <Link
                    to="/admin"
                    key={t.value}
                    search={{ ...search, filter: t.value }}
                    className={(search.filter ?? "all") === t.value ? "active" : ""}
                  >
                    {t.label}
                    <span>0</span>
                  </Link>
                ))}
              </div>
              <div className="admin-list-toolbar">
                <div className="store-search">
                  <Search size={18} />
                  <input
                    aria-label={view === "customers" ? "بحث العملاء" : "بحث الطلبات"}
                    placeholder={
                      view === "customers"
                        ? "ابحث عن اسم العميل أو البريد..."
                        : "ابحث برقم الطلب أو اسم العميل..."
                    }
                    value={search.q ?? ""}
                    onChange={(e) =>
                      void navigate({
                        search: { ...search, q: e.target.value || undefined },
                        replace: true,
                      })
                    }
                  />
                </div>
                <Select
                  value={search.sort ?? "newest"}
                  dir="rtl"
                  onValueChange={(sort) => void navigate({ search: { ...search, sort } })}
                >
                  <SelectTrigger aria-label="ترتيب السجلات" className="sort-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="newest">الأحدث أولاً</SelectItem>
                    <SelectItem value="oldest">الأقدم أولاً</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="admin-table-head">
                {(view === "customers"
                  ? ["العميل", "البريد الإلكتروني", "حالة الحساب", "تاريخ التسجيل", "الإجراءات"]
                  : ["رقم الطلب", "العميل", "حالة الطلب", "تاريخ الطلب", "الإجراءات"]
                ).map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
              <EmptyState
                icon={view === "customers" ? UsersRound : ShoppingBag}
                title={
                  search.q
                    ? "لا توجد نتائج مطابقة"
                    : view === "customers"
                      ? "لا توجد حسابات عملاء بعد"
                      : "لا توجد طلبات بعد"
                }
                description={
                  view === "customers"
                    ? "ستتمكن من مراجعة العملاء واعتماد أو رفض حساباتهم بعد تفعيل التسجيل والصلاحيات."
                    : "ستظهر الطلبات الفعلية وتفاصيلها هنا بعد تفعيل الطلب الآمن. التصدير غير متاح دون بيانات."
                }
              />
            </section>
          )}
          {view === "catalog" && (
            <>
              <div className="inline-notice">
                <ShieldCheck size={20} />
                <p>
                  تختار الصيدلية المنتجات من Teryaq Flow، وتراجع الاسم المعروض وسعر البيع ووحدة
                  البيع قبل النشر. لا يتم استيراد جميع الأصناف تلقائياً.
                </p>
              </div>
              <section className="admin-panel">
                <div className="admin-list-toolbar">
                  <div className="store-search">
                    <Search size={18} />
                    <input
                      aria-label="بحث الكتالوج"
                      placeholder="ابحث عن منتج في كتالوج المتجر..."
                      value={search.q ?? ""}
                      onChange={(e) =>
                        void navigate({
                          search: { ...search, q: e.target.value || undefined },
                          replace: true,
                        })
                      }
                    />
                  </div>
                  <span className="badge">0 منتجات منشورة</span>
                </div>
                <div className="admin-table-head">
                  <span>المنتج والاسم المعروض</span>
                  <span>القسم</span>
                  <span>السعر والوحدة</span>
                  <span>حالة النشر</span>
                  <span>ترتيب العرض</span>
                </div>
                <EmptyState
                  title="الكتالوج غير متصل بعد"
                  description="ربط Teryaq Flow مطلوب لاختيار المنتجات ومراجعة الوصف والصورة والأسعار وإدارة النشر."
                >
                  <Link
                    to="/admin"
                    search={{ view: "connection" }}
                    className="button button-outline"
                  >
                    عرض حالة الربط <ArrowLeft size={16} />
                  </Link>
                </EmptyState>
              </section>
            </>
          )}
          {view === "categories" && (
            <section className="admin-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>أقسام المتجر</h2>
                  <p className="small-note">
                    الأقسام الأولية للواجهة. تعديل الحالة والترتيب ينتظر تفعيل الإدارة الآمنة.
                  </p>
                </div>
                <span className="badge">7 أقسام</span>
              </div>
              <div className="admin-categories">
                {categories.map((c, index) => (
                  <div key={c.id}>
                    <GripVertical size={18} className="muted" />
                    <span className="category-row-icon">
                      <c.icon size={21} />
                    </span>
                    <strong>{c.name}</strong>
                    <span className={c.available ? "badge" : "badge badge-neutral"}>
                      {c.available ? "متاح" : "قريباً"}
                    </span>
                    <span className="muted">{index + 1}</span>
                    <button className="button button-small button-outline" disabled>
                      تعديل
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
          {view === "settings" && (
            <div className="settings-grid">
              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <h2>هوية الصيدلية</h2>
                </div>
                <div className="settings-form">
                  <Brand />
                  <label>
                    اسم الصيدلية بالعربية
                    <input defaultValue="صيدلية الترياق الشافي" />
                  </label>
                  <label>
                    اسم الصيدلية بالإنجليزية
                    <input defaultValue="Al Teriaq Pharmacy" dir="ltr" />
                  </label>
                  <p className="small-note">
                    يمكن معاينة الحقول، لكن الحفظ غير متاح قبل تفعيل الإدارة.
                  </p>
                </div>
              </section>
              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <h2>معلومات التواصل</h2>
                </div>
                <div className="settings-form">
                  <label>
                    رقم واتساب
                    <input type="tel" placeholder="لم تتم إضافة رقم بعد" dir="ltr" />
                  </label>
                  <label>
                    البريد الإلكتروني
                    <input type="email" placeholder="لم تتم إضافة بريد بعد" dir="ltr" />
                  </label>
                  <label>
                    عنوان الصيدلية
                    <input placeholder="لم تتم إضافة عنوان بعد" />
                  </label>
                  <label>
                    ساعات العمل
                    <input placeholder="لم تتم إضافة ساعات العمل بعد" />
                  </label>
                </div>
              </section>
              <section className="admin-panel settings-banner">
                <div className="admin-panel-heading">
                  <h2>بانر الصفحة الرئيسية</h2>
                  <span className="badge">واجهة أولية</span>
                </div>
                <div className="settings-form">
                  <label>
                    عنوان البانر
                    <input defaultValue="لصحتك نهتم، ولجمالك نعتني." />
                  </label>
                  <label>
                    وصف البانر
                    <textarea defaultValue="كل ما تحتاجه لصحتك وعنايتك اليومية، في مكان واحد تثق به." />
                  </label>
                </div>
              </section>
              <div className="settings-save">
                <span className="small-note">
                  لم تُحفظ أي تغييرات. يتطلب الحفظ تفعيل تسجيل الإدارة والتخزين.
                </span>
                <button className="button button-primary" disabled>
                  <Save size={17} /> حفظ الإعدادات
                </button>
              </div>
            </div>
          )}
          {view === "connection" && (
            <>
              <section className="admin-panel connection-panel">
                <div className="connection-top">
                  <span className="connection-icon">
                    <Unplug size={35} />
                  </span>
                  <div>
                    <h2>Teryaq Flow</h2>
                    <p>المصدر المعتمد لكتالوج المتجر</p>
                  </div>
                  <span className="badge badge-warm">غير متصل</span>
                </div>
                <div className="connection-description">
                  <h3>لم يتم إعداد الربط الفعلي بعد</h3>
                  <p>
                    لم يتم توفير عنوان الخدمة أو بيانات الوصول أو عقد التكامل. لا يتم جلب منتجات أو
                    مخزون أو أسعار من أي نظام خارجي.
                  </p>
                  <button className="button button-outline" disabled>
                    <RefreshCw size={17} /> فحص الاتصال
                  </button>
                </div>
                <div className="flow-diagram">
                  <div>
                    <strong>Almohaseb3</strong>
                    <small>نظام المحاسبة والمخزون</small>
                  </div>
                  <ArrowLeft />
                  <div>
                    <strong>Teryaq SQL Connector</strong>
                    <small>ناقل بيانات المخزون</small>
                  </div>
                  <ArrowLeft />
                  <div>
                    <strong>Teryaq Flow</strong>
                    <small>كتالوج المتجر المعتمد</small>
                  </div>
                  <ArrowLeft />
                  <div>
                    <strong>متجر الترياق</strong>
                    <small>المنتجات المختارة فقط</small>
                  </div>
                </div>
                <p className="small-note">
                  المخطط يوضّح الربط المستقبلي فقط. جميع الاتصالات غير مفعّلة.
                </p>
              </section>
              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <h2>قبل تفعيل المتجر</h2>
                </div>
                <div className="integration-checklist">
                  {[
                    "توفير عقد API وبيانات الوصول الآمنة لـ Teryaq Flow",
                    "تفعيل حسابات العملاء وصلاحيات الإدارة على الخادم",
                    "اختيار المنتجات ومراجعة الأسماء والصور والأسعار",
                    "التحقق من الأسعار والتوفر على الخادم قبل إرسال الطلب",
                    "إضافة رقم واتساب ومعلومات التواصل المعتمدة",
                  ].map((t) => (
                    <div key={t}>
                      <span>
                        <Check size={13} />
                      </span>
                      {t}
                    </div>
                  ))}
                </div>
              </section>
              <div className="inline-notice">
                <ShieldCheck size={20} />
                <p>
                  لا يوجد اتصال مباشر بـ SQL Server أو SQL Connector. ولا يتم إنشاء نظام مخزون أو
                  تسعير مستقل في هذا المتجر.
                </p>
              </div>
            </>
          )}
        </main>
        <footer className="admin-footer">
          <span>الترياق الشافي · لوحة الإدارة</span>
          <span>واجهة أولية — الخدمات غير متصلة</span>
        </footer>
      </div>
      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="right" dir="rtl" className="admin-mobile-sheet">
          <SheetTitle className="sr-only">قائمة الإدارة</SheetTitle>
          <SheetDescription className="sr-only">التنقل بين أقسام لوحة الإدارة</SheetDescription>
          {nav}
        </SheetContent>
      </Sheet>
    </div>
  );
}
