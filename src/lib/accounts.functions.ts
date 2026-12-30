import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  CUSTOMER_STATUSES,
  STAFF_ROLES,
  sectionsForRoles,
  type AdminAccess,
  type AuditEntry,
  type CustomerList,
} from "./accounts";
import { assertManager, cleanSearchTerm, managerActionError } from "./accounts.server";

/** Staff roles of the signed-in caller and the admin sections they may open. */
export const getAdminAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminAccess> => {
    const { data, error } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    if (error) {
      console.error("[accounts] access lookup failed", error.message);
      throw new Error("تعذر التحقق من الصلاحيات.");
    }
    const roles = data.map((row) => row.role);
    return { roles, sections: sectionsForRoles(roles) };
  });

const listInput = z.object({
  filter: z.enum(["all", ...CUSTOMER_STATUSES]).default("all"),
  q: z.string().max(200).default(""),
  sort: z.enum(["newest", "oldest"]).default("newest"),
  limit: z.number().int().min(1).max(200).default(50),
});

/** Manager only: real customer accounts with their status and staff role. */
export const listCustomers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => listInput.parse(data))
  .handler(async ({ data, context }): Promise<CustomerList> => {
    const { supabase } = context;
    await assertManager(supabase, context.userId);

    let query = supabase
      .from("profiles")
      .select("id,email,full_name,phone,status,created_at", { count: "exact" });
    if (data.filter !== "all") query = query.eq("status", data.filter);
    const term = cleanSearchTerm(data.q);
    if (term) {
      const like = `"%${term}%"`;
      query = query.or(`full_name.ilike.${like},email.ilike.${like},phone.ilike.${like}`);
    }
    const ascending = data.sort === "oldest";
    const [page, ...statusCounts] = await Promise.all([
      query.order("created_at", { ascending }).order("id", { ascending }).limit(data.limit),
      ...CUSTOMER_STATUSES.map((status) =>
        supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", status),
      ),
    ]);
    if (page.error) {
      console.error("[accounts] customer list failed", page.error.message);
      throw new Error("تعذر تحميل حسابات العملاء.");
    }

    const ids = page.data.map((row) => row.id);
    const roleByUser = new Map<string, (typeof STAFF_ROLES)[number]>();
    if (ids.length > 0) {
      const roles = await supabase.from("user_roles").select("user_id,role").in("user_id", ids);
      if (roles.error) {
        console.error("[accounts] role list failed", roles.error.message);
        throw new Error("تعذر تحميل أدوار الموظفين.");
      }
      for (const row of roles.data) roleByUser.set(row.user_id, row.role);
    }

    return {
      rows: page.data.map((row) => ({
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        phone: row.phone,
        status: row.status,
        createdAt: row.created_at,
        role: roleByUser.get(row.id) ?? null,
      })),
      total: page.count ?? page.data.length,
      counts: {
        pending: statusCounts[0]?.count ?? 0,
        approved: statusCounts[1]?.count ?? 0,
        rejected: statusCounts[2]?.count ?? 0,
      },
    };
  });

/** Manager only: approve or reject a customer account. The database records it in the audit log. */
export const setCustomerStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ userId: z.string().uuid(), status: z.enum(["approved", "rejected"]) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertManager(context.supabase, context.userId);
    const { error } = await context.supabase.rpc("set_customer_status", {
      _user_id: data.userId,
      _status: data.status,
    });
    if (error) throw managerActionError(error);
    return { ok: true };
  });

/** Manager only: give a person one staff role, or remove it with role null. Audited by the database. */
export const setStaffRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ userId: z.string().uuid(), role: z.enum(STAFF_ROLES).nullable() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertManager(context.supabase, context.userId);
    const { error } =
      data.role === null
        ? await context.supabase.rpc("remove_staff_roles", { _user_id: data.userId })
        : await context.supabase.rpc("set_staff_role", { _user_id: data.userId, _role: data.role });
    if (error) throw managerActionError(error);
    return { ok: true };
  });

/** Manager only: the latest role changes and customer approvals. */
export const listAuditLog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AuditEntry[]> => {
    const { supabase } = context;
    await assertManager(supabase, context.userId);
    const log = await supabase
      .from("audit_log")
      .select("id,actor_id,action,target_user_id,details,created_at")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(10);
    if (log.error) {
      console.error("[accounts] audit list failed", log.error.message);
      throw new Error("تعذر تحميل سجل النشاط.");
    }
    const ids = [
      ...new Set(
        log.data.flatMap((row) =>
          row.actor_id ? [row.actor_id, row.target_user_id] : [row.target_user_id],
        ),
      ),
    ];
    const names = new Map<string, string>();
    if (ids.length > 0) {
      const people = await supabase.from("profiles").select("id,full_name,email").in("id", ids);
      for (const person of people.data ?? []) {
        names.set(person.id, person.full_name || person.email);
      }
    }
    return log.data.map((row) => {
      const details: Record<string, string> = {};
      if (row.details && typeof row.details === "object" && !Array.isArray(row.details)) {
        for (const [key, value] of Object.entries(row.details)) {
          if (typeof value === "string") details[key] = value;
        }
      }
      return {
        id: row.id,
        action: row.action,
        actorName: row.actor_id ? (names.get(row.actor_id) ?? "حساب محذوف") : "قاعدة البيانات",
        targetName: names.get(row.target_user_id) ?? "حساب محذوف",
        details,
        createdAt: row.created_at,
      };
    });
  });
