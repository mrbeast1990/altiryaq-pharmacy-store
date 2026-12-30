import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AdminPage } from "@/components/pharmacy/admin";
import { pageHead } from "@/lib/pharmacy";
export const Route = createFileRoute("/admin")({
  validateSearch: z.object({
    view: z.string().optional(),
    filter: z.string().optional(),
    q: z.string().optional(),
    sort: z.string().optional(),
  }),
  head: () => ({
    ...pageHead("لوحة الإدارة", "معاينة إدارة صيدلية الترياق الشافي."),
    meta: [
      ...pageHead("لوحة الإدارة", "معاينة إدارة صيدلية الترياق الشافي.").meta,
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});
