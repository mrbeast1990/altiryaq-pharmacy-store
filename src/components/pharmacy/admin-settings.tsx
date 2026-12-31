import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Save } from "lucide-react";
import { Brand } from "./brand";
import { Switch } from "@/components/ui/switch";
import { usePublicSettings } from "@/hooks/use-site-settings";
import { checkSettings, type SettingsErrors, type SiteSettings } from "@/lib/settings";
import { saveSettings } from "@/lib/settings.functions";

type TextField = Exclude<keyof SiteSettings, "deliveryAvailable">;
type Notice = { kind: "success" | "error"; text: string } | null;

export function SettingsPanel() {
  const { settings, loaded } = usePublicSettings();
  const router = useRouter();
  const save = useServerFn(saveSettings);
  const [saved, setSaved] = useState(settings);
  const [form, setForm] = useState(settings);
  const [errors, setErrors] = useState<SettingsErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);

  const mutation = useMutation({
    mutationFn: (data: SiteSettings) => save({ data }),
    onSuccess: (result) => {
      setSaved(result);
      setForm(result);
      setNotice({ kind: "success", text: "تم حفظ الإعدادات، وهي ظاهرة الآن في المتجر." });
      void router.invalidate();
    },
    onError: (error) => {
      const text =
        error instanceof Error && /[\u0600-\u06FF]/.test(error.message) ? error.message : "";
      setNotice({ kind: "error", text: text || "تعذر حفظ الإعدادات. يرجى المحاولة مجدداً." });
    },
  });

  const change = <K extends keyof SiteSettings>(field: K, value: SiteSettings[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors(({ [field]: _removed, ...rest }) => rest);
    setNotice(null);
  };

  const text = (
    field: TextField,
    label: string,
    options: { ltr?: boolean; hint?: string } = {},
  ) => (
    <label>
      {label}
      <input
        value={form[field]}
        dir={options.ltr ? "ltr" : undefined}
        placeholder={options.hint ?? "لم تتم الإضافة بعد"}
        aria-invalid={errors[field] ? true : undefined}
        onChange={(event) => change(field, event.target.value)}
      />
      {errors[field] && <span className="field-error">{errors[field]}</span>}
    </label>
  );

  const area = (field: TextField, label: string, rows: number) => (
    <label>
      {label}
      <textarea
        rows={rows}
        value={form[field]}
        aria-invalid={errors[field] ? true : undefined}
        onChange={(event) => change(field, event.target.value)}
      />
      {errors[field] && <span className="field-error">{errors[field]}</span>}
    </label>
  );

  return (
    <form
      className="settings-grid"
      noValidate
      data-testid="settings-form"
      onSubmit={(event) => {
        event.preventDefault();
        const checked = checkSettings(form);
        if (!checked.ok) {
          setErrors(checked.errors);
          setNotice({ kind: "error", text: "يرجى تصحيح الحقول المشار إليها ثم الحفظ." });
          return;
        }
        setErrors({});
        mutation.mutate(checked.data);
      }}
    >
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <h2>هوية الصيدلية</h2>
        </div>
        <div className="settings-form">
          <Brand />
          {text("nameAr", "اسم الصيدلية بالعربية")}
          {text("nameEn", "اسم الصيدلية بالإنجليزية", { ltr: true })}
        </div>
      </section>
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <h2>معلومات التواصل</h2>
        </div>
        <div className="settings-form">
          {text("phone", "رقم الهاتف", { ltr: true, hint: "لم تتم إضافة رقم بعد" })}
          {text("whatsapp", "رقم واتساب", {
            ltr: true,
            hint: "بالصيغة الدولية، يبدأ بعلامة +",
          })}
          {text("email", "البريد الإلكتروني", { ltr: true, hint: "لم تتم إضافة بريد بعد" })}
          {text("address", "عنوان الصيدلية", { hint: "لم تتم إضافة عنوان بعد" })}
          {text("openingHours", "ساعات العمل", { hint: "لم تتم إضافة ساعات العمل بعد" })}
        </div>
      </section>
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <h2>التوصيل</h2>
        </div>
        <div className="settings-form">
          <div className="settings-switch">
            <span id="delivery-label">خدمة التوصيل متاحة</span>
            <span dir="ltr">
              <Switch
                aria-labelledby="delivery-label"
                checked={form.deliveryAvailable}
                onCheckedChange={(value) => change("deliveryAvailable", value)}
              />
            </span>
          </div>
          {text("deliveryText", "نص التوصيل", { hint: "يظهر للعملاء عند تفعيل التوصيل" })}
          <p className="small-note">
            لا يظهر أي شيء عن التوصيل في المتجر ما دامت الخدمة غير مفعّلة.
          </p>
        </div>
      </section>
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <h2>بانر الصفحة الرئيسية</h2>
        </div>
        <div className="settings-form">
          {area("bannerHeading", "عنوان البانر", 2)}
          {area("bannerSubheading", "وصف البانر", 2)}
          {text("bannerImageUrl", "رابط صورة البانر (اختياري)", {
            ltr: true,
            hint: "https://",
          })}
          <p className="small-note">اترك الرابط فارغاً لاستخدام الصورة الحالية.</p>
        </div>
      </section>
      <div className="settings-save">
        {notice ? (
          <p
            className={notice.kind === "error" ? "form-notice form-notice-error" : "form-notice"}
            role={notice.kind === "error" ? "alert" : "status"}
          >
            {notice.text}
          </p>
        ) : (
          <span className="small-note">
            {!loaded
              ? "تعذر تحميل الإعدادات المحفوظة. أعد تحميل الصفحة قبل التعديل."
              : dirty
                ? "لديك تغييرات غير محفوظة."
                : "لا توجد تغييرات غير محفوظة."}
          </span>
        )}
        <button
          type="submit"
          className="button button-primary"
          disabled={!loaded || !dirty || mutation.isPending}
        >
          <Save size={17} /> {mutation.isPending ? "جارٍ الحفظ..." : "حفظ الإعدادات"}
        </button>
      </div>
    </form>
  );
}
