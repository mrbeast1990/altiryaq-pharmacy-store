import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Search,
  UserRound,
  ShoppingBag,
  Menu,
  ShieldCheck,
  HeartHandshake,
  MessageCircle,
  ChevronDown,
  Plus,
  Instagram,
  Mail,
  CircleHelp,
} from "lucide-react";
import { Brand } from "./brand";
import { EmptyState } from "./empty-state";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
  SheetClose,
} from "@/components/ui/sheet";
import { categories } from "@/lib/pharmacy";
import { useAuth } from "@/hooks/use-auth";
import { useSiteSettings } from "@/hooks/use-site-settings";
import { whatsappLink } from "@/lib/settings";

export function StoreShell({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState(false);
  const [menu, setMenu] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const { user } = useAuth();
  const settings = useSiteSettings();
  const whatsapp = whatsappLink(settings.whatsapp);
  useEffect(() => setHydrated(true), []);
  return (
    <div data-testid={hydrated ? "store-ready" : "store-loading"}>
      <div className="announcement">
        <span>
          <HeartHandshake size={15} /> عناية تستحقها، وثقة تعتمد عليها
        </span>
        <Link to="/about">
          أهلاً بك في {settings.nameAr} <ArrowLeft size={13} />
        </Link>
      </div>
      <header className="site-header">
        <div className="container header-main">
          <button
            className="icon-button mobile-menu"
            onClick={() => setMenu(true)}
            aria-label="فتح القائمة"
          >
            <Menu />
          </button>
          <Brand />
          <form
            className="header-search"
            onSubmit={(e) => {
              e.preventDefault();
              void navigate({ to: "/store", search: q.trim() ? { q: q.trim() } : {} });
            }}
          >
            <Search size={20} />
            <input
              aria-label="البحث في المتجر"
              placeholder="ابحث عن كل ما تحتاجه للعناية بصحتك..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <kbd>بحث</kbd>
          </form>
          <div className="header-actions">
            <Link to="/account" className="account-link">
              <UserRound size={22} />
              <span>
                <small>{user ? "تم تسجيل الدخول" : "أهلاً بك"}</small>
                <strong>حسابي</strong>
              </span>
            </Link>
            <span className="action-divider" />
            <button
              className="cart-button"
              aria-label="فتح سلة التسوق"
              onClick={() => setCart(true)}
            >
              <span className="cart-icon">
                <ShoppingBag size={23} />
                <b>0</b>
              </span>
              <span>سلة التسوق</span>
            </button>
          </div>
        </div>
        <nav className="desktop-nav container" aria-label="التنقل الرئيسي">
          <div>
            <Link to="/" activeProps={{ className: "active" }} activeOptions={{ exact: true }}>
              الرئيسية
            </Link>
            <Link to="/store" activeProps={{ className: "active" }}>
              المتجر <ChevronDown size={13} />
            </Link>
            {categories
              .filter((c) => c.available)
              .map((c) => (
                <Link key={c.id} to="/store" search={{ category: c.id }}>
                  {c.name}
                </Link>
              ))}
            <Link to="/offers" className="offers-link">
              العروض <span className="nav-dot" />
            </Link>
          </div>
          <Link to="/about" className="nav-about">
            عن الصيدلية <ArrowLeft size={14} />
          </Link>
        </nav>
      </header>
      {children}
      <footer className="site-footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Brand />
            <p>
              معك في كل خطوة نحو صحة أفضل.
              <br />
              عناية موثوقة لك ولمن تحب.
            </p>
            <div className="social-icons">
              {whatsapp ? (
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label="واتساب">
                  <MessageCircle size={18} />
                </a>
              ) : (
                <Link to="/about" aria-label="معلومات التواصل">
                  <MessageCircle size={18} />
                </Link>
              )}
              <Link to="/about" aria-label="قنوات التواصل">
                <Instagram size={18} />
              </Link>
              {settings.email ? (
                <a href={`mailto:${settings.email}`} aria-label="البريد الإلكتروني">
                  <Mail size={18} />
                </a>
              ) : (
                <Link to="/about" aria-label="التواصل مع الصيدلية">
                  <Mail size={18} />
                </Link>
              )}
            </div>
          </div>
          <div>
            <h3>تسوّق معنا</h3>
            <Link to="/store">جميع الأقسام</Link>
            <Link to="/store" search={{ category: "cosmetics" }}>
              الكوزمتك
            </Link>
            <Link to="/store" search={{ category: "baby" }}>
              مستلزمات الأطفال
            </Link>
            <Link to="/store" search={{ category: "vitamins" }}>
              الفيتامينات والمكملات
            </Link>
          </div>
          <div>
            <h3>روابط تهمّك</h3>
            <Link to="/about">عن الصيدلية</Link>
            <Link to="/account">حسابي</Link>
            <Link to="/account" search={{ tab: "orders" }}>
              طلباتي
            </Link>
            <Link to="/about">المساعدة والتواصل</Link>
          </div>
          <div className="footer-help">
            <h3>نحن هنا للعناية بك</h3>
            <p>لديك سؤال؟ يسعدنا أن نساعدك.</p>
            {settings.address && <p data-testid="footer-address">{settings.address}</p>}
            {settings.openingHours && <p data-testid="footer-hours">{settings.openingHours}</p>}
            {settings.phone && (
              <a href={`tel:${settings.phone}`} dir="ltr" className="footer-phone">
                {settings.phone}
              </a>
            )}
            {settings.deliveryAvailable && <p>{settings.deliveryText || "خدمة التوصيل متاحة"}</p>}
            {whatsapp ? (
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="button button-outline"
              >
                <MessageCircle size={17} /> تواصل عبر واتساب <ArrowLeft size={16} />
              </a>
            ) : (
              <Link to="/about" className="button button-outline">
                <MessageCircle size={17} /> تواصل مع الصيدلية <ArrowLeft size={16} />
              </Link>
            )}
            <small>
              <ShieldCheck size={14} /> خصوصيتك وأمانك أولويتنا
            </small>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>
            © {new Date().getFullYear()} {settings.nameAr}. جميع الحقوق محفوظة.
          </span>
          <span>
            صحتك، أولاً <Plus size={12} />
          </span>
        </div>
      </footer>
      <Link to="/about" className="floating-help" aria-label="المساعدة والتواصل">
        <MessageCircle size={24} />
      </Link>
      <Sheet open={cart} onOpenChange={setCart}>
        <SheetContent side="left" className="cart-sheet" dir="rtl">
          <SheetTitle>
            سلة التسوق <span className="muted">(0)</span>
          </SheetTitle>
          <SheetDescription>اختياراتك للعناية بصحتك في مكان واحد</SheetDescription>
          <EmptyState
            title="سلتك تنتظر اختياراتك"
            description="لا توجد منتجات في السلة بعد. تصفّح الأقسام واكتشف ما يناسبك."
            icon={ShoppingBag}
          >
            <SheetClose asChild>
              <Link to="/store" className="button button-primary">
                تصفّح المتجر <ArrowLeft size={16} />
              </Link>
            </SheetClose>
          </EmptyState>
          <div className="cart-notice">
            <ShieldCheck size={19} />
            <p>الأسعار وإرسال الطلبات متاحة للحسابات المعتمدة فقط.</p>
          </div>
          <button className="button button-primary" disabled>
            <MessageCircle size={18} /> إتمام الطلب عبر واتساب
          </button>
          <p className="small-note">يتطلب إتمام الطلب ربط المتجر والتحقق من الأسعار والتوفر.</p>
        </SheetContent>
      </Sheet>
      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="right" dir="rtl">
          <SheetTitle>القائمة الرئيسية</SheetTitle>
          <SheetDescription>{settings.nameAr}</SheetDescription>
          <div className="mobile-nav">
            {[
              { to: "/" as const, name: "الرئيسية" },
              { to: "/store" as const, name: "المتجر" },
              { to: "/offers" as const, name: "العروض" },
              { to: "/account" as const, name: "حسابي" },
              { to: "/about" as const, name: "عن الصيدلية" },
            ].map((item) => (
              <SheetClose asChild key={item.to}>
                <Link to={item.to}>
                  {item.name}
                  <ArrowLeft size={17} />
                </Link>
              </SheetClose>
            ))}
          </div>
          <div className="mobile-nav-note">
            <CircleHelp size={20} /> عناية موثوقة، في كل وقت
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
