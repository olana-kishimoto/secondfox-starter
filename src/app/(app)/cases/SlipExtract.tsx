"use client";

import { useActionState, useEffect, useState } from "react";
import { extractFromSlip } from "./ai-actions";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { SubmitButton } from "@/components/ui/SubmitButton";

type FillFields = {
  title?: string;
  customer_name?: string;
  amount?: string;
  due_date?: string;
  memo?: string;
};

export function SlipExtract({ onFill }: { onFill: (fields: FillFields) => void }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(extractFromSlip, null);

  useEffect(() => {
    if (state?.ok) {
      onFill({
        title: state.fields.title ?? undefined,
        customer_name: state.fields.customer_name ?? undefined,
        amount: state.fields.amount ?? undefined,
        due_date: state.fields.due_date ?? undefined,
        memo: state.fields.memo ?? undefined,
      });
      setOpen(false);
    }
  }, [state, onFill]);

  if (!open) {
    return (
      <Button type="button" variant="ghost" onClick={() => setOpen(true)}>
        伝票から読み取る
      </Button>
    );
  }

  return (
    <div className="rounded-md border border-line bg-base/40 p-4">
      <div className="mb-2 text-[11px] font-medium text-muted">伝票テキストを貼り付けて読み取る</div>
      <form action={action}>
        <Textarea
          id="slip-text"
          name="text"
          rows={6}
          placeholder="伝票の内容をここに貼り付けてください。件名・顧客名・金額・納期を読み取ります。"
        />
        {state && !state.ok && (
          <p className="mt-1 text-[12px] text-bad">{state.error}</p>
        )}
        <div className="mt-3 flex gap-2">
          <SubmitButton pendingLabel="読み取り中…">読み取る</SubmitButton>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            閉じる
          </Button>
        </div>
      </form>
    </div>
  );
}
