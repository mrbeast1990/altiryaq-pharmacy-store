import { createFileRoute, Link } from "@tanstack/react-router";
import {
  HeartHandshake,
  ShieldCheck,
  MapPin,
  MessageCircle,
  Clock3,
  ArrowLeft,
} from "lucide-react";
import { pageHead } from "@/lib/pharmacy";
export const Route = createFileRoute("/about")({
  head: () => pageHead("عن الصيدلية والتواصل", "تعرف على صيدلية الترياق الشافي ومعلومات التواصل."),
  component: AboutPage,
});
function AboutPage() {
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
        <h1>صيدلية الترياق الشافي</h1>
        <p>
          نؤمن أن العناية تبدأ بالثقة. نعمل على تقديم تجربة بسيطة وواضحة تساعدك على اختيار ما يناسب
          صحتك وعنايتك اليومية.
        </p>
        <span className="about-tag">
          <ShieldCheck size={17} /> صحتك وراحتك أولويتنا
        </span>
      </div>
      <div className="contact-cards">
        {[
          { icon: MapPin, title: "موقع الصيدلية", text: "سيتم إضافة العنوان المعتمد من الصيدلية." },
          { icon: Clock3, title: "ساعات العمل", text: "سيتم الإعلان عن ساعات العمل قريباً." },
          {
            icon: MessageCircle,
            title: "تواصل عبر واتساب",
            text: "رقم واتساب غير مضاف بعد. التواصل غير متاح حالياً.",
          },
        ].map((c) => (
          <div className="contact-card" key={c.title}>
            <c.icon size={25} />
            <h3>{c.title}</h3>
            <p>{c.text}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
