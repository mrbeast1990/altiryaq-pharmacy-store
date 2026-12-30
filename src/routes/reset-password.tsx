import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { LockKeyhole, ArrowLeft } from "lucide-react";
import { pageHead } from "@/lib/pharmacy";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage } from "@/lib/accounts";

export const Route = createFileRoute("/reset-password")({
  head: () =>
    pageHead("إعادة تعيين كلمة المرور", "تعيين كلمة مرور جديدة لحسابك في صيدلية الترياق الشافي."),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  // The recovery link signs the person in; without that session the link is invalid or expired.
  const { user, ready } = useAuth();
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password !== String(form.get("confirm") ?? "")) {
      setMessage("كلمتا المرور غير متطابقتين.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setMessage(authErrorMessage(error));
      return;
    }
    setDone(true);
    setMessage("تم تغيير كلمة المرور بنجاح.");
  }

  return (
    <main className="container reset-main">
      <section className="account-form-card">
        <div className="account-title">
          <span className="empty-icon">
            <LockKeyhole size={25} />
          </span>
          <h1>كلمة مرور جديدة</h1>
          <p>
            {!ready
              ? "جارٍ التحقق من رابط الاستعادة..."
              : user
                ? "اختر كلمة مرور جديدة لحسابك."
                : "رابط الاستعادة غير صالح أو انتهت صلاحيته."}
          </p>
        </div>
        {ready && !user && (
          <div className="account-form">
            <p className="form-notice" role="alert">
              افتح هذه الصفحة من الرابط المرسل إلى بريدك، أو اطلب رابطاً جديداً.
            </p>
            <Link to="/account" search={{ tab: "forgot" }} className="button button-primary">
              طلب رابط جديد <ArrowLeft size={16} />
            </Link>
          </div>
        )}
        {user && !done && (
          <form className="account-form" onSubmit={(e) => void handleSubmit(e)}>
            <label>
              كلمة المرور الجديدة
              <input
                name="password"
                type="password"
                minLength={8}
                required
                autoComplete="new-password"
                placeholder="8 أحرف على الأقل"
              />
            </label>
            <label>
              تأكيد كلمة المرور
              <input
                name="confirm"
                type="password"
                minLength={8}
                required
                autoComplete="new-password"
                placeholder="أعد إدخال كلمة المرور"
              />
            </label>
            <button className="button button-primary" disabled={busy}>
              {busy ? "جارٍ الحفظ..." : "إعادة تعيين كلمة المرور"}
            </button>
            {message && (
              <p className="form-notice" role="status">
                {message}
              </p>
            )}
          </form>
        )}
        {done && (
          <div className="account-form">
            <p className="form-notice" role="status">
              {message}
            </p>
            <button
              className="button button-primary"
              onClick={() => void navigate({ to: "/account" })}
            >
              الانتقال إلى حسابي <ArrowLeft size={16} />
            </button>
          </div>
        )}
        <Link to="/account" className="text-link">
          العودة إلى حسابي <ArrowLeft size={15} />
        </Link>
      </section>
    </main>
  );
}
