import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

// The session lives in the browser, so this gate runs client-side only.
// It protects the screen; every server function re-checks the caller itself.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      throw redirect({ to: "/account", search: { redirect: "/admin" } });
    }
    return { userId: data.user.id };
  },
  component: () => <Outlet />,
});
