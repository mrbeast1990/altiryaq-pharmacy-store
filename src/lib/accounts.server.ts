import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Client = SupabaseClient<Database>;

/** Throws unless the signed-in caller holds the manager role (checked in the database). */
export async function assertManager(supabase: Client, userId: string): Promise<void> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "manager" });
  if (error) {
    console.error("[accounts] role check failed", error.message);
    throw new Error("تعذر التحقق من الصلاحيات.");
  }
  if (data !== true) throw new Error("هذا الإجراء متاح للمدير فقط.");
}

/** Arabic message for a failed manager action. */
export function managerActionError(error: { code?: string; message: string }): Error {
  console.error("[accounts] manager action failed", error.code, error.message);
  if (error.code === "42501") return new Error("هذا الإجراء متاح للمدير فقط.");
  if (error.code === "22023") return new Error("لا يمكنك تغيير دورك بنفسك.");
  if (error.code === "P0002") return new Error("الحساب غير موجود.");
  return new Error("تعذر حفظ التغيير. يرجى المحاولة مجدداً.");
}

/** Keeps letters, digits and the few symbols a name, email or phone search needs. */
export function cleanSearchTerm(value: string): string {
  return value
    .replace(/[^\p{L}\p{N}@._+\- ]/gu, "")
    .trim()
    .slice(0, 80);
}

/** The caller's current approval status, read from the database; null when it cannot be read. */
export async function getCustomerStatus(supabase: Client, userId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("status")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    console.error("[accounts] status lookup failed", error.message);
    return null;
  }
  return data?.status ?? null;
}
