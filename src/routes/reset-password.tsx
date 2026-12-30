import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { LockKeyhole, Info, ArrowLeft } from "lucide-react";
import { pageHead } from "@/lib/pharmacy";
export const Route = createFileRoute("/reset-password")({
  head: () =>
    pageHead("إعادة تعيين كلمة المرور", "واجهة استعادة كلمة المرور لحساب صيدلية الترياق الشافي."),
  component: ResetPasswordPage,
});
function ResetPasswordPage() {
  const [message, setMessage] = useState(false);
  return (
    <main className="container reset-main">
      <section className="account-form-card">
        <div className="preview-notice">
          <Info size={17} /> خدمة الحسابات غير متصلة بعد
        </div>
        <div className="account-title">
          <span className="empty-icon">
            <LockKeyhole size={25} />
          </span>
          <h1>كلمة مرور جديدة</h1>
          <p>ستتطلب هذه الصفحة رابط استعادة صالحاً عند تفعيل الحسابات.</p>
        </div>
        <form
          className="account-form"
          onSubmit={(e) => {
            e.preventDefault();
            setMessage(true);
          }}
        >
          <label>
            كلمة المرور الجديدة
            <input
              type="password"
              minLength={8}
              required
              autoComplete="new-password"
              placeholder="8 أحرف على الأقل"
            />
          </label>
          <button className="button button-primary">إعادة تعيين كلمة المرور</button>
          {message && (
            <p className="form-notice" role="status">
              لا يمكن تغيير كلمة المرور قبل ربط خدمة الحسابات. لم يتم حفظ أي بيانات.
            </p>
          )}
        </form>
        <Link to="/account" className="text-link">
          العودة إلى حسابي <ArrowLeft size={15} />
        </Link>
      </section>
    </main>
  );
}
