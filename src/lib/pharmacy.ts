import { Baby, Pill, Sparkles, HeartPulse, Stethoscope, Droplets, Scissors } from "lucide-react";
import skincare from "@/assets/pharmacy-editorial.asset.json";
import baby from "@/assets/baby-category.asset.json";
import vitamins from "@/assets/vitamins-category.asset.json";

export const editorialImage = skincare.url;
export const categories = [
  {
    id: "cosmetics",
    name: "الكوزمتك",
    subtitle: "جمال يبدأ بعناية",
    available: true,
    icon: Sparkles,
    image: skincare.url,
    tone: "mint",
  },
  {
    id: "baby",
    name: "مستلزمات الأطفال",
    subtitle: "عناية بكل التفاصيل الصغيرة",
    available: true,
    icon: Baby,
    image: baby.url,
    tone: "peach",
  },
  {
    id: "vitamins",
    name: "الفيتامينات والمكملات",
    subtitle: "خطوة نحو حياة متوازنة",
    available: true,
    icon: Pill,
    image: vitamins.url,
    tone: "sand",
  },
  {
    id: "medicines",
    name: "الأدوية",
    subtitle: "قريباً في متجرنا",
    available: false,
    icon: HeartPulse,
  },
  {
    id: "medical",
    name: "المستلزمات الطبية",
    subtitle: "قريباً في متجرنا",
    available: false,
    icon: Stethoscope,
  },
  {
    id: "personal",
    name: "العناية الشخصية",
    subtitle: "قريباً في متجرنا",
    available: false,
    icon: Droplets,
  },
  {
    id: "hair",
    name: "العناية بالشعر",
    subtitle: "قريباً في متجرنا",
    available: false,
    icon: Scissors,
  },
];
export function pageHead(title: string, description: string) {
  const fullTitle = `${title} | صيدلية الترياق الشافي`;
  return {
    meta: [
      { title: fullTitle },
      { name: "description", content: description },
      { property: "og:title", content: fullTitle },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
