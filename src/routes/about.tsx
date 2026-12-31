import { createFileRoute, Link } from "@tanstack/react-router";
import {
  HeartHandshake,
  ShieldCheck,
  MapPin,
  Phone,
  Mail,
  Truck,
  MessageCircle,
  Clock3,
  ArrowLeft,
} from "lucide-react";
import { pageHead } from "@/lib/pharmacy";
import { useSiteSettings } from "@/hooks/use-site-settings";
import { whatsappLink } from "@/lib/settings";
export const Route = createFileRoute("/about")({
  head: () => pageHead("عن الصيدلية والتواصل", "تعرف على صيدلية الترياق الشافي ومعلومات التواصل."),
  component: AboutPage,
});
function AboutPage() {
  const settings = useSiteSettings();
  const whatsapp = whatsappLink(settings.whatsapp);
  const cards = [
    {
      icon: MapPin,
      title: "موقع الصيدلية",
      text: settings.address || "سيتم إضافة العنوان المعتمد من الصيدلية.",
    },
    {
      icon: Clock3,
      title: "ساعات العمل",
      text: settings.openingHours || "سيتم الإعلان عن ساعات العمل قريباً.",
    },
    {
      icon: MessageCircle,
      title: "تواصل عبر واتساب",
      text: settings.whatsapp || "رقم واتساب غير مضاف بعد. التواصل غير متاح حالياً.",
      href: whatsapp,
      ltr: Boolean(settings.whatsapp),
    },
    ...(settings.phone
      ? [
          {
            icon: Phone,
            title: "الهاتف",
            text: settings.phone,
            href: `tel:${settings.phone}`,
            ltr: true,
          },
        ]
      : []),
    ...(settings.email
      ? [
          {
            icon: Mail,
            title: "البريد الإلكتروني",
            text: settings.email,
            href: `mailto:${settings.email}`,
            ltr: true,
          },
        ]
      : []),
    ...(settings.deliveryAvailable
      ? [{ icon: Truck, title: "التوصيل", text: settings.deliveryText || "خدمة التوصيل متاحة." }]
      : []),
  ];
  return (
    <main className="container page-main">
      <div className="breadcrumbs">
        <Link to="/">الرئيسية</Link>
        <ArrowLeft size={12} />
        <span>عن الصيدلية</span>
      </div>
      <div className="about-intro">
        <span className="empty-icon">
          <HeartHandshake size={32} />
        </span>
        <span className="section-kicker">معك، في رحلة العناية</span>
        <h1>{settings.nameAr}</h1>
        <p>
          نؤمن أن العناية تبدأ بالثقة. نعمل على تقديم تجربة بسيطة وواضحة تساعدك على اختيار ما يناسب
          صحتك وعنايتك اليومية.
        </p>
        <span className="about-tag">
          <ShieldCheck size={17} /> صحتك وراحتك أولويتنا
        </span>
      </div>
      <div className="contact-cards">
        {cards.map((c) => (
          <div className="contact-card" key={c.title}>
            <c.icon size={25} />
            <h3>{c.title}</h3>
            <p>
              {"href" in c && c.href ? (
                <a
                  href={c.href}
                  dir="ltr"
                  className="contact-link"
                  {...(c.href.startsWith("https")
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                >
                  {c.text}
                </a>
              ) : (
                c.text
              )}
            </p>
          </div>
        ))}
      </div>
    </main>
  );
}
