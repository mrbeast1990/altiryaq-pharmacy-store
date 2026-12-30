import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  LockKeyhole,
  LogOut,
  ShieldCheck,
  UserRound,
  PackageOpen,
  Mail,
} from "lucide-react";
import { pageHead } from "@/lib/pharmacy";
import { EmptyState } from "@/components/pharmacy/empty-state";
import { useAuth, useSignOut } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, statusLabels, type CustomerStatus } from "@/lib/accounts";

const profileSchema = z.object({
  fullName: z.string().trim().min(2, "يرجى إدخال الاسم الكامل.").max(120, "الاسم طويل جداً."),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+][0-9\s-]{5,19}$/, "يرجى إدخال رقم هاتف صحيح."),
});

const statusNotes: Record<CustomerStatus, string> = {
  pending: "حسابك قيد مراجعة الصيدلية. ستتاح الأسعار والطلبات بعد اعتماده.",
  approved: "تم اعتماد حسابك من الصيدلية.",
  rejected: "لم يتم اعتماد حسابك. يمكنك التواصل مع الصيدلية للاستفسار.",
};

export const Route = createFileRoute("/account")({
  validateSearch: z.object({ tab: z.string().optional(), redirect: z.string().optional() }),
  head: () =>
    pageHead("حسابي", "تسجيل الدخول وإنشاء حساب ومتابعة طلباتك في صيدلية الترياق الشافي."),
  component: AccountPage,
});
function AccountPage() {
  const { tab, redirect } = Route.useSearch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const requested = ["register", "forgot", "orders", "status"].includes(tab ?? "") ? tab : "login";
  const mode = user && requested !== "orders" ? "status" : requested;
  const [visible, setVisible] = useState(false);
  const [notice, setNoticeText] = useState("");
  const [busy, setBusy] = useState(false);
  const setNotice = (value: false | string) => setNoticeText(value || "");

  useEffect(() => {
    // A confirmation or recovery link that has expired comes back with an error in the address.
    if (window.location.hash.includes("error_code=")) {
      setNoticeText("انتهت صلاحية الرابط أو سبق استخدامه. يرجى طلب رابط جديد.");
    }
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setBusy(true);
    setNoticeText("");
    try {
      if (mode === "register") {
        const profile = profileSchema.safeParse({
          fullName: form.get("name"),
          phone: form.get("phone"),
        });
        if (!profile.success) {
          setNoticeText(profile.error.issues[0]?.message ?? "يرجى التحقق من البيانات.");
          return;
        }
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/account`,
            data: { full_name: profile.data.fullName, phone: profile.data.phone },
          },
        });
        setNoticeText(
          error
            ? authErrorMessage(error)
            : "تم استلام طلبك. أرسلنا رابط التأكيد إلى بريدك الإلكتروني؛ افتحه لتفعيل حسابك ثم سجّل الدخول.",
        );
        if (!error) formElement.reset();
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        setNoticeText(
          error
            ? authErrorMessage(error)
            : "إذا كان هذا البريد مسجلاً لدينا، ستصلك رسالة تتضمن رابط إعادة تعيين كلمة المرور.",
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) setNoticeText(authErrorMessage(error));
        else if (redirect === "/admin") await navigate({ to: "/admin" });
      }
    } finally {
      setBusy(false);
    }
  }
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
          {!user && (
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
          )}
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
                    : mode === "orders"
                      ? "متابعة طلباتك من مكان واحد."
                      : user
                        ? (user.email ?? "")
                        : "سجّل الدخول لعرض حالة حسابك."}
            </p>
          </div>
          {user && mode === "status" ? (
            <SignedInAccount userId={user.id} />
          ) : mode === "orders" || mode === "status" ? (
            <EmptyState
              compact
              icon={mode === "orders" ? PackageOpen : ShieldCheck}
              title={
                mode === "orders"
                  ? user
                    ? "لا توجد طلبات حتى الآن"
                    : "سجّل الدخول لعرض طلباتك"
                  : "لم يتم تسجيل الدخول"
              }
              description={
                user
                  ? "استقبال الطلبات غير مفعّل بعد. ستظهر طلباتك هنا عند تفعيله."
                  : "سجّل الدخول إلى حسابك لمتابعة حالته وطلباتك."
              }
            >
              {!user && (
                <Link to="/account" className="button button-primary">
                  تسجيل الدخول <ArrowLeft size={16} />
                </Link>
              )}
            </EmptyState>
          ) : (
            <form key={mode} className="account-form" onSubmit={(e) => void handleSubmit(e)}>
              {mode === "register" && (
                <label>
                  الاسم الكامل
                  <input
                    name="name"
                    required
                    maxLength={120}
                    autoComplete="name"
                    placeholder="أدخل اسمك الكامل"
                  />
                </label>
              )}
              {mode === "register" && (
                <label>
                  رقم الهاتف
                  <input
                    name="phone"
                    type="tel"
                    required
                    dir="ltr"
                    maxLength={20}
                    autoComplete="tel"
                    placeholder="رقم الهاتف"
                  />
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
              <button className="button button-primary" type="submit" disabled={busy}>
                {busy
                  ? "جارٍ الإرسال..."
                  : mode === "register"
                    ? "إنشاء حساب"
                    : mode === "forgot"
                      ? "طلب رابط الاستعادة"
                      : "تسجيل الدخول"}
                <ArrowLeft size={17} />
              </button>
              {notice && (
                <p className="form-notice" role="status">
                  {notice}
                </p>
              )}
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

function SignedInAccount({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const profile = useQuery({
    queryKey: ["my-profile", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name,phone,status")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw new Error("تعذر تحميل بيانات الحساب.");
      return data;
    },
  });

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = profileSchema.safeParse({
      fullName: form.get("name"),
      phone: form.get("phone"),
    });
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message ?? "يرجى التحقق من البيانات.");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: parsed.data.fullName, phone: parsed.data.phone })
      .eq("id", userId);
    setSaving(false);
    setMessage(error ? "تعذر حفظ البيانات. يرجى المحاولة مجدداً." : "تم حفظ بياناتك.");
    if (!error) await queryClient.invalidateQueries({ queryKey: ["my-profile", userId] });
  }

  if (profile.isPending) return <p className="small-note">جارٍ تحميل بيانات الحساب...</p>;
  if (profile.isError || !profile.data) {
    return (
      <div className="account-form">
        <p className="form-notice" role="alert">
          تعذر تحميل بيانات الحساب. يرجى المحاولة لاحقاً.
        </p>
        <button className="button button-outline" type="button" onClick={() => void signOut()}>
          <LogOut size={16} /> تسجيل الخروج
        </button>
      </div>
    );
  }
  const { status } = profile.data;
  return (
    <form className="account-form" onSubmit={(e) => void save(e)}>
      <p className="form-approval" data-testid="account-status">
        <ShieldCheck size={16} />
        <span>
          <span className={status === "approved" ? "badge" : "badge badge-warm"}>
            {statusLabels[status]}
          </span>{" "}
          {statusNotes[status]}
        </span>
      </p>
      <label>
        الاسم الكامل
        <input
          name="name"
          required
          maxLength={120}
          autoComplete="name"
          defaultValue={profile.data.full_name}
        />
      </label>
      <label>
        رقم الهاتف
        <input
          name="phone"
          type="tel"
          required
          dir="ltr"
          maxLength={20}
          autoComplete="tel"
          defaultValue={profile.data.phone}
        />
      </label>
      <button className="button button-primary" type="submit" disabled={saving}>
        {saving ? "جارٍ الحفظ..." : "حفظ البيانات"}
      </button>
      {message && (
        <p className="form-notice" role="status">
          {message}
        </p>
      )}
      <button className="button button-outline" type="button" onClick={() => void signOut()}>
        <LogOut size={16} /> تسجيل الخروج
      </button>
    </form>
  );
}
