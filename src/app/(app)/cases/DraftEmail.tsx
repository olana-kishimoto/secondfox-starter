"use client";

import { useActionState, useState } from "react";
import { draftDeliveryEmail } from "./ai-actions";
import { Button } from "@/components/ui/Button";
import { SubmitButton } from "@/components/ui/SubmitButton";

type CaseData = {
  title?: string;
  customer_name?: string;
  due_date?: string;
  amount?: string;
  memo?: string;
};

export function DraftEmail({ caseData }: { caseData: CaseData }) {
  const [state, action] = useActionState(draftDeliveryEmail, null);
  const [copied, setCopied] = useState(false);

  return (
    <div>
      <div className="mb-2 text-[11px] font-medium text-muted">納期確認メール</div>
      <form action={action}>
        <input type="hidden" name="title" value={caseData.title ?? ""} />
        <input type="hidden" name="customer_name" value={caseData.customer_name ?? ""} />
        <input type="hidden" name="due_date" value={caseData.due_date ?? ""} />
        <input type="hidden" name="amount" value={caseData.amount ?? ""} />
        <input type="hidden" name="memo" value={caseData.memo ?? ""} />
        {state && !state.ok && (
          <p className="mb-2 text-[12px] text-bad">{state.error}</p>
        )}
        {state?.ok ? (
          <div className="mt-2">
            <textarea
              readOnly
              className="w-full rounded border border-line bg-surface p-3 text-[12px] leading-[1.8] text-text"
              rows={12}
              value={state.draft}
            />
            <div className="mt-2 flex gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  navigator.clipboard
                    .writeText(state.draft)
                    .then(() => {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    })
                    .catch(() => {});
                }}
              >
                {copied ? "コピーしました" : "コピー"}
              </Button>
              <SubmitButton pendingLabel="生成中…" variant="ghost">
                再生成
              </SubmitButton>
            </div>
          </div>
        ) : (
          <SubmitButton pendingLabel="生成中…">下書きを作る</SubmitButton>
        )}
      </form>
    </div>
  );
}
