import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, getRouteApi } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Clock3, Search, UsersRound, X } from "lucide-react";
import { EmptyState } from "./empty-state";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import {
  CUSTOMER_STATUSES,
  STAFF_ROLES,
  describeAudit,
  roleLabels,
  statusLabels,
  type CustomerStatus,
  type StaffRole,
} from "@/lib/accounts";
import {
  listAuditLog,
  listCustomers,
  setCustomerStatus,
  setStaffRole,
} from "@/lib/accounts.functions";

const route = getRouteApi("/_authenticated/admin");
const PAGE = 50;
const NO_ROLE = "none";
const dateFormat = new Intl.DateTimeFormat("ar-u-nu-latn", { dateStyle: "medium" });
const formatDate = (value: string) => dateFormat.format(new Date(value));
const badgeClass = (status: CustomerStatus) =>
  status === "approved"
    ? "badge"
    : status === "pending"
      ? "badge badge-warm"
      : "badge badge-neutral";

type ListParams = {
  filter: "all" | CustomerStatus;
  q: string;
  sort: "newest" | "oldest";
  limit: number;
};

function useCustomers(params: ListParams, enabled = true) {
  const list = useServerFn(listCustomers);
  return useQuery({
    queryKey: ["admin", "customers", params],
    queryFn: () => list({ data: params }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

const pendingParams: ListParams = { filter: "pending", q: "", sort: "oldest", limit: 5 };

/** Number of accounts waiting for review; 0 for staff who cannot review accounts. */
export function usePendingCount(enabled: boolean): number {
  return useCustomers(pendingParams, enabled).data?.counts.pending ?? 0;
}

export function PendingAccountsPanel() {
  const pending = useCustomers(pendingParams);
  if (pending.isError) {
    return <p className="small-note admin-panel-note">تعذر تحميل الحسابات.</p>;
  }
  if (!pending.data || pending.data.rows.length === 0) {
    return (
      <EmptyState
        compact
        icon={UsersRound}
        title={pending.isPending ? "جارٍ التحميل..." : "لا توجد حسابات للمراجعة"}
        description="الحسابات الجديدة تظهر هنا فور تسجيلها."
      />
    );
  }
  return (
    <div className="readiness-list">
      {pending.data.rows.map((row) => (
        <div key={row.id}>
          <span>
            <Clock3 size={19} /> {row.fullName || row.email}
          </span>
          <Link to="/admin" search={{ view: "customers", filter: "pending" }}>
            مراجعة
          </Link>
        </div>
      ))}
    </div>
  );
}

export function ActivityPanel() {
  const load = useServerFn(listAuditLog);
  const log = useQuery({ queryKey: ["admin", "audit"], queryFn: () => load() });
  if (log.isError) return <p className="small-note admin-panel-note">تعذر تحميل سجل النشاط.</p>;
  if (!log.data || log.data.length === 0) {
    return (
      <EmptyState
        compact
        icon={Clock3}
        title={log.isPending ? "جارٍ التحميل..." : "لا يوجد نشاط مسجل"}
        description="يُسجَّل هنا كل تغيير في أدوار الموظفين واعتماد حسابات العملاء."
      />
    );
  }
  return (
    <div className="readiness-list" data-testid="audit-log">
      {log.data.map((entry) => (
        <div key={entry.id}>
          <span>
            <Clock3 size={19} /> {describeAudit(entry)}
          </span>
          <span className="muted">
            {entry.actorName} · {formatDate(entry.createdAt)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function CustomersPanel() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [limit, setLimit] = useState(PAGE);
  const [feedback, setFeedback] = useState("");

  const filter = CUSTOMER_STATUSES.find((status) => status === search.filter) ?? "all";
  const sort = search.sort === "oldest" ? "oldest" : "newest";
  const customers = useCustomers({ filter, q: search.q ?? "", sort, limit });

  const changeStatus = useServerFn(setCustomerStatus);
  const changeRole = useServerFn(setStaffRole);
  const onDone = {
    onSuccess: async () => {
      setFeedback("");
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error: Error) => setFeedback(error.message || "تعذر حفظ التغيير."),
  };
  const statusMutation = useMutation({
    mutationFn: (input: { userId: string; status: "approved" | "rejected" }) =>
      changeStatus({ data: input }),
    ...onDone,
  });
  const roleMutation = useMutation({
    mutationFn: (input: { userId: string; role: StaffRole | null }) => changeRole({ data: input }),
    ...onDone,
  });
  const busy = statusMutation.isPending || roleMutation.isPending;

  const counts = customers.data?.counts;
  const tabs = [
    {
      value: "all",
      label: "الكل",
      count: counts ? counts.pending + counts.approved + counts.rejected : 0,
    },
    ...CUSTOMER_STATUSES.map((status) => ({
      value: status,
      label: statusLabels[status],
      count: counts?.[status] ?? 0,
    })),
  ];
  const rows = customers.data?.rows ?? [];

  return (
    <section className="admin-panel" data-testid="customers-panel">
      <div className="admin-filter-tabs">
        {tabs.map((tab) => (
          <Link
            to="/admin"
            key={tab.value}
            search={{ ...search, filter: tab.value }}
            className={filter === tab.value ? "active" : ""}
          >
            {tab.label}
            <span>{tab.count}</span>
          </Link>
        ))}
      </div>
      <div className="admin-list-toolbar">
        <div className="store-search">
          <Search size={18} />
          <input
            aria-label="بحث العملاء"
            placeholder="ابحث عن اسم العميل أو البريد أو الهاتف..."
            value={search.q ?? ""}
            onChange={(e) =>
              void navigate({
                search: { ...search, q: e.target.value || undefined },
                replace: true,
              })
            }
          />
        </div>
        <Select
          value={sort}
          dir="rtl"
          onValueChange={(value) => void navigate({ search: { ...search, sort: value } })}
        >
          <SelectTrigger aria-label="ترتيب السجلات" className="sort-select">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">الأحدث أولاً</SelectItem>
            <SelectItem value="oldest">الأقدم أولاً</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {feedback && (
        <p className="form-notice admin-panel-note" role="alert">
          {feedback}
        </p>
      )}
      <div className="admin-table-head customers-grid">
        {["العميل", "البريد الإلكتروني", "حالة الحساب", "تاريخ التسجيل", "الإجراءات"].map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
      {customers.isError ? (
        <EmptyState
          icon={UsersRound}
          title="تعذر تحميل حسابات العملاء"
          description="يرجى تحديث الصفحة والمحاولة مجدداً."
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title={
            customers.isPending
              ? "جارٍ تحميل الحسابات..."
              : search.q
                ? "لا توجد نتائج مطابقة"
                : "لا توجد حسابات عملاء بعد"
          }
          description="تظهر هنا الحسابات المسجلة فعلياً لمراجعتها واعتمادها أو رفضها."
        />
      ) : (
        rows.map((row) => (
          <div className="admin-table-row customers-grid" key={row.id} data-testid="customer-row">
            <span>
              <strong>{row.fullName || "—"}</strong>
              <small dir="ltr">{row.phone}</small>
            </span>
            <span dir="ltr" className="customer-email">
              {row.email}
            </span>
            <span>
              <span className={badgeClass(row.status)}>{statusLabels[row.status]}</span>
            </span>
            <span className="muted">{formatDate(row.createdAt)}</span>
            <span className="customer-actions">
              <button
                className="button button-small button-primary"
                disabled={busy || row.status === "approved"}
                onClick={() => statusMutation.mutate({ userId: row.id, status: "approved" })}
              >
                <Check size={14} /> اعتماد
              </button>
              <button
                className="button button-small button-outline"
                disabled={busy || row.status === "rejected"}
                onClick={() => statusMutation.mutate({ userId: row.id, status: "rejected" })}
              >
                <X size={14} /> رفض
              </button>
              <Select
                value={row.role ?? NO_ROLE}
                dir="rtl"
                disabled={busy || row.id === user?.id}
                onValueChange={(value) =>
                  roleMutation.mutate({
                    userId: row.id,
                    role: STAFF_ROLES.find((role) => role === value) ?? null,
                  })
                }
              >
                <SelectTrigger
                  aria-label={`دور ${row.fullName || row.email}`}
                  className="sort-select role-select"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_ROLE}>عميل (بدون دور)</SelectItem>
                  {STAFF_ROLES.map((role) => (
                    <SelectItem key={role} value={role}>
                      {roleLabels[role]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </span>
          </div>
        ))
      )}
      {customers.data && customers.data.total > rows.length && (
        <div className="admin-list-toolbar">
          <button
            className="button button-small button-outline"
            disabled={customers.isFetching}
            onClick={() => setLimit((value) => Math.min(value + PAGE, 200))}
          >
            عرض المزيد
          </button>
        </div>
      )}
    </section>
  );
}
