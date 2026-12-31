import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ShieldCheck,
  HeartHandshake,
  BadgeCheck,
  Sparkles,
  LockKeyhole,
  Gift,
  Leaf,
  Check,
  Plus,
} from "lucide-react";
import { categories, editorialImage } from "@/lib/pharmacy";
import { EmptyState } from "./empty-state";
import { useSiteSettings } from "@/hooks/use-site-settings";

export function HomePage() {
  const settings = useSiteSettings();
  const headingLines = settings.bannerHeading.split("\n");
  const lastLine = headingLines.pop() ?? "";
  const cut = lastLine.lastIndexOf(" ");
  const subLines = settings.bannerSubheading.split("\n").filter(Boolean);
  return (
    <main>
      <div className="container">
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">
              <span /> عناية تصنع الفرق
            </span>
            <h1>
              {headingLines.map((text) => (
                <span key={text} className="hero-line">
                  {text}
                </span>
              ))}
              {lastLine.slice(0, cut + 1)}
              <span>{lastLine.slice(cut + 1)}</span>
            </h1>
            {subLines.length > 0 && (
              <p>
                {subLines.map((text, index) => (
                  <span key={text}>
                    {index > 0 && <br />}
                    {text}
                  </span>
                ))}
              </p>
            )}
            <Link to="/store" className="button button-primary">
              اكتشف المتجر <ArrowLeft size={18} />
            </Link>
            <div className="hero-trust">
              <ShieldCheck size={17} /> عناية موثوقة <i /> اختيارات بعناية
            </div>
          </div>
          <div className="hero-visual">
            <img
              src={settings.bannerImageUrl || editorialImage}
              alt={
                settings.bannerImageUrl
                  ? `صورة ${settings.nameAr}`
                  : "صورة تعبيرية للعناية بالبشرة مع أوراق طبيعية"
              }
              fetchPriority="high"
            />
            <div className="hero-image-label">
              <span className="label-icon">
                <Leaf size={18} />
              </span>
              <span>
                <strong>العناية تبدأ من هنا</strong>
                <small>لأنك تستحق الأفضل</small>
              </span>
              <Check size={17} />
            </div>
            <span className="hero-corner">CARE, WITH CONFIDENCE.</span>
          </div>
        </section>
        <div className="trust-strip">
          <div>
            <ShieldCheck />
            <span>
              <strong>ثقة في كل اختيار</strong>
              <small>منتجات يختارها فريق الصيدلية</small>
            </span>
          </div>
          <div>
            <BadgeCheck />
            <span>
              <strong>عناية متخصصة</strong>
              <small>صحتك وراحتك في الأولوية</small>
            </span>
          </div>
          <div>
            <HeartHandshake />
            <span>
              <strong>قريبون منك دائماً</strong>
              <small>نرافقك في رحلة العناية</small>
            </span>
          </div>
          <div>
            <LockKeyhole />
            <span>
              <strong>تسوّق بكل اطمئنان</strong>
              <small>حماية لبياناتك وخصوصيتك</small>
            </span>
          </div>
        </div>
        <section className="home-section category-section">
          <div className="section-heading">
            <div>
              <span className="section-kicker">عناية تناسب احتياجاتك</span>
              <h2>تسوّق حسب القسم</h2>
            </div>
            <Link to="/store" className="text-link">
              جميع الأقسام <ArrowLeft size={17} />
            </Link>
          </div>
          <div className="category-cards">
            {categories
              .filter((c) => c.available)
              .map((c) => (
                <Link
                  to="/store"
                  search={{ category: c.id }}
                  key={c.id}
                  className={`category-card tone-${c.tone}`}
                >
                  <div className="category-copy">
                    <span className="category-mini-icon">
                      <c.icon size={18} />
                    </span>
                    <h3>{c.name}</h3>
                    <p>{c.subtitle}</p>
                    <span className="category-discover">
                      اكتشف القسم <ArrowLeft size={17} />
                    </span>
                  </div>
                  <img src={c.image} alt={`صورة تعبيرية لقسم ${c.name}`} loading="lazy" />
                </Link>
              ))}
          </div>
          <div className="coming-categories">
            <span>قريباً في متجرنا</span>
            {categories
              .filter((c) => !c.available)
              .map((c) => (
                <Link to="/store" search={{ category: c.id }} key={c.id}>
                  <c.icon size={18} />
                  {c.name}
                  <span>قريباً</span>
                </Link>
              ))}
          </div>
        </section>
        <section className="home-section featured-section">
          <div className="section-heading">
            <div>
              <span className="section-kicker">اختياراتنا لك</span>
              <h2>
                عناية مختارة بعناية <Sparkles size={23} />
              </h2>
            </div>
            <Link to="/store" className="text-link">
              عرض جميع المنتجات <ArrowLeft size={17} />
            </Link>
          </div>
          <div className="catalog-empty">
            <EmptyState
              title="اختيارات جديدة، قريباً"
              description="نعمل على تجهيز مجموعة من المنتجات المختارة بعناية. ستظهر هنا بعد مراجعتها واعتمادها من الصيدلية."
              compact
            />
            <div className="catalog-empty-bottom">
              <span>
                <span className="status-dot" /> المتجر في مرحلة التجهيز
              </span>
              <Link to="/store">
                تصفّح الأقسام <ArrowLeft size={15} />
              </Link>
            </div>
          </div>
        </section>
        <section className="care-banner">
          <div className="care-pattern">
            <Plus />
            <Plus />
            <Plus />
          </div>
          <span className="care-icon">
            <Gift size={32} strokeWidth={1.4} />
          </span>
          <div>
            <span className="section-kicker">القليل من الاهتمام، الكثير من العناية</span>
            <h2>عروض تستحق أن تنتظرها</h2>
            <p>عروض مختارة لروتين عنايتك. ترقّب كل جديد من الترياق الشافي.</p>
          </div>
          <Link to="/offers" className="button button-outline">
            اكتشف العروض <ArrowLeft size={17} />
          </Link>
        </section>
        <section className="account-callout">
          <div className="account-callout-icon">
            <ShieldCheck size={27} />
          </div>
          <div>
            <h3>حسابك، بداية تجربة أفضل</h3>
            <p>بعد اعتماد حسابك، يمكنك الاطلاع على الأسعار وإرسال طلباتك بكل سهولة.</p>
          </div>
          <Link to="/account" search={{ tab: "register" }} className="text-link">
            إنشاء حساب <ArrowLeft size={17} />
          </Link>
        </section>
      </div>
    </main>
  );
}
