import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw } from "lucide-react";
import type { FlowConnectionTestResult } from "@/lib/flow";
import { testFlowConnection } from "@/lib/flow.functions";

const resultLabels: Record<FlowConnectionTestResult["status"], string> = {
  connected: "متصل",
  rejected: "المفتاح مرفوض",
  unavailable: "تعذر الاتصال",
  not_configured: "المفتاح غير مهيأ",
};

/** A manual manager action. The server returns only a safe status and product count. */
export function ConnectionTest() {
  const run = useServerFn(testFlowConnection);
  const [cooldown, setCooldown] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const mutation = useMutation({
    mutationFn: () => run(),
    onSettled: () => {
      setCooldown(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        setCooldown(false);
        timer.current = null;
      }, 3000);
    },
  });
  const result = mutation.data;

  return (
    <div className="connection-test" data-testid="connection-test">
      <button
        type="button"
        className="button button-outline"
        aria-label="اختبار الاتصال"
        aria-busy={mutation.isPending}
        disabled={mutation.isPending || cooldown}
        onClick={() => mutation.mutate()}
      >
        <RefreshCw size={17} />
        {mutation.isPending ? "جارٍ الاختبار..." : cooldown ? "انتظر قليلاً..." : "اختبار الاتصال"}
      </button>
      {result && (
        <div className="connection-test-result" role="status" data-testid="connection-test-result">
          <span
            className={`badge ${
              result.status === "connected"
                ? ""
                : result.status === "rejected"
                  ? "badge-warm"
                  : "badge-neutral"
            }`}
          >
            {resultLabels[result.status]}
          </span>
          {result.status === "connected" && (
            <span>
              عدد المنتجات: <bdi>{result.productCount}</bdi>
            </span>
          )}
        </div>
      )}
      {mutation.isError && (
        <p className="form-notice form-notice-error" role="alert">
          تعذر إجراء الاختبار. يرجى المحاولة مجدداً.
        </p>
      )}
    </div>
  );
}
