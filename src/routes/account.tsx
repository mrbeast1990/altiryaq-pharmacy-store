import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
  UserRound,
  PackageOpen,
  Info,
  Mail,
} from "lucide-react";
import { pageHead } from "@/lib/pharmacy";
import { EmptyState } from "@/components/pharmacy/empty-state";
export const Route = createFileRoute("/account")({
  validateSearch: z.object({ tab: z.string().optional() }),
  head: () =>
    pageHead("حسابي", "تسجيل الدخول وإنشاء حساب ومتابعة طلباتك في صيدلية الترياق الشافي."),
  component: AccountPage,
});
function AccountPage() {
  const { tab } = Route.useSearch();
  const mode = ["register", "forgot", "orders", "status"].includes(tab ?? "") ? tab : "login";
  const [visible, setVisible] = useState(false);
  const [notice, setNotice] = useState(false);
  const title =
    mode === "register"
      ? "بداية عناية أفضل"
      : mode === "forgot"
        ? "نسيت كلمة المرور؟"
        : mode === "orders"
          ? "طلباتي"
          : mode === "status"
            ? "حالة حسابك"
            : "أهلاً بعودتك";
  return (
    <main className="container account-main">
      <div className="breadcrumbs">
        <Link to="/">الرئيسية</Link>
        <ArrowLeft size={12} />
        <span>حسابي</span>
      </div>
      <div className="account-layout">
        <aside className="account-story">
          <span className="story-icon">
            <ShieldCheck size={42} strokeWidth={1.3} />
          </span>
          <span className="section-kicker">حسابك في الترياق الشافي</span>
          <h1>
            عناية أقرب.
            <br />
            تجربة أفضل.
          </h1>
          <p>
            كل ما تحتاجه للعناية بك وبعائلتك،
            <br />
            في حساب واحد.
          </p>
          <div className="story-benefits">
            <span>
              <LockKeyhole size={19} /> الاطلاع على الأسعار بعد اعتماد حسابك
            </span>
            <span>
              <PackageOpen size={19} /> متابعة طلباتك بكل سهولة
            </span>
            <span>
              <ShieldCheck size={19} /> بياناتك بأمان، دائماً
            </span>
          </div>
          <small>تخضع الحسابات الجديدة لمراجعة واعتماد الصيدلية.</small>
        </aside>
        <section className="account-form-card">
          <div className="preview-notice">
            <Info size={17} />
            <span>معاينة الواجهة — تسجيل الدخول غير متصل بعد</span>
          </div>
          <div className="account-tabs">
            <Link
              to="/account"
              search={{ tab: "login" }}
              className={mode === "login" ? "active" : ""}
              onClick={() => setNotice(false)}
            >
              تسجيل الدخول
            </Link>
            <Link
              to="/account"
              search={{ tab: "register" }}
              className={mode === "register" ? "active" : ""}
              onClick={() => setNotice(false)}
            >
              إنشاء حساب
            </Link>
          </div>
          <div className="account-title">
            <span className="empty-icon">
              {mode === "forgot" ? <Mail size={24} /> : <UserRound size={24} />}
            </span>
            <h2>{title}</h2>
            <p>
              {mode === "register"
                ? "أنشئ حسابك لبدء تجربة تسوّق موثوقة."
                : mode === "forgot"
                  ? "أدخل بريدك الإلكتروني لاستعادة الوصول إلى حسابك."
                  : mode === "login"
                    ? "سجّل دخولك إلى حسابك لمتابعة العناية."
                    : "سجّل الدخول بعد تفعيل خدمة الحسابات."}
            </p>
          </div>
          {mode === "orders" || mode === "status" ? (
            <EmptyState
              compact
              icon={mode === "orders" ? PackageOpen : ShieldCheck}
              title={mode === "orders" ? "لا توجد طلبات لعرضها" : "لم يتم تسجيل الدخول"}
              description="خدمة الحسابات غير متصلة حالياً. لا توجد بيانات عملاء أو طلبات في هذه المعاينة."
            >
              <Link to="/account" className="button button-primary">
                تسجيل الدخول <ArrowLeft size={16} />
              </Link>
            </EmptyState>
          ) : (
            <form
              key={mode}
              className="account-form"
              onSubmit={(e) => {
                e.preventDefault();
                setNotice(true);
              }}
            >
              {mode === "register" && (
                <label>
                  الاسم الكامل
                  <input name="name" required autoComplete="name" placeholder="أدخل اسمك الكامل" />
                </label>
              )}
              <label>
                البريد الإلكتروني
                <input
                  name="email"
                  type="email"
                  required
                  dir="ltr"
                  autoComplete="email"
                  placeholder="name@example.com"
                />
              </label>
              {mode !== "forgot" && (
                <label>
                  كلمة المرور
                  <div className="password-field">
                    <input
                      name="password"
                      type={visible ? "text" : "password"}
                      required
                      minLength={8}
                      autoComplete={mode === "register" ? "new-password" : "current-password"}
                      placeholder="أدخل كلمة المرور"
                    />
                    <button
                      type="button"
                      aria-label={visible ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </label>
              )}
              {mode === "login" && (
                <Link
                  to="/account"
                  search={{ tab: "forgot" }}
                  className="forgot-link"
                  onClick={() => setNotice(false)}
                >
                  نسيت كلمة المرور؟
                </Link>
              )}
              {mode === "register" && (
                <p className="form-approval">
                  <ShieldCheck size={16} /> بعد التسجيل، تراجع الصيدلية حسابك قبل إتاحة الأسعار
                  والطلبات.
                </p>
              )}
              <button className="button button-primary" type="submit">
                {mode === "register"
                  ? "إنشاء حساب"
                  : mode === "forgot"
                    ? "طلب رابط الاستعادة"
                    : "تسجيل الدخول"}
                <ArrowLeft size={17} />
              </button>
              {notice && (
                <p className="form-notice" role="status">
                  خدمة الحسابات غير متصلة بعد. لم يتم إرسال أو حفظ أي بيانات.
                </p>
              )}
              <p className="small-note">هذه معاينة فقط. لن تُحفظ أو تُرسل البيانات المدخلة.</p>
              {mode === "forgot" && (
                <Link to="/account" className="text-link" onClick={() => setNotice(false)}>
                  العودة لتسجيل الدخول <ArrowLeft size={15} />
                </Link>
              )}
            </form>
          )}
          <div className="account-help">
            <Link to="/account" search={{ tab: "status" }}>
              حالة الحساب
            </Link>
            <span>·</span>
            <Link to="/account" search={{ tab: "orders" }}>
              سجل الطلبات
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
