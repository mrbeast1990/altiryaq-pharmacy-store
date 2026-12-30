import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/pharmacy/home";
import { editorialImage, pageHead } from "@/lib/pharmacy";
export const Route = createFileRoute("/")({
  head: () => ({
    ...pageHead(
      "عناية لصحتك وجمالك",
      "صيدلية الترياق الشافي، وجهتك للعناية بالصحة والجمال ومستلزمات الأطفال.",
    ),
    meta: [
      ...pageHead(
        "عناية لصحتك وجمالك",
        "صيدلية الترياق الشافي، وجهتك للعناية بالصحة والجمال ومستلزمات الأطفال.",
      ).meta,
      { property: "og:image", content: editorialImage },
      { name: "twitter:image", content: editorialImage },
    ],
  }),
  component: HomePage,
});
