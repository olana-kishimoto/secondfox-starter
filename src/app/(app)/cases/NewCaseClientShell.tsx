"use client";

import { useState } from "react";
import { CaseForm, type CustomerOption, type CaseValues } from "./CaseForm";
import { SlipExtract } from "./SlipExtract";

const DEFAULTS: CaseValues = {
  title: "",
  customer_id: "",
  status: "draft",
  amount: 0,
  due_date: "",
  memo: "",
};

export function NewCaseClientShell({
  action,
  customers,
}: {
  action: (formData: FormData) => void | Promise<void>;
  customers: CustomerOption[];
}) {
  const [initial, setInitial] = useState<CaseValues>(DEFAULTS);

  function handleFill(fields: {
    title?: string;
    amount?: string;
    due_date?: string;
    memo?: string;
  }) {
    setInitial((prev) => ({
      ...prev,
      title: fields.title ?? prev.title,
      amount: fields.amount
        ? Math.round(Number(fields.amount.replace(/[^\d]/g, ""))) || prev.amount
        : prev.amount,
      due_date: fields.due_date ?? prev.due_date,
      memo: fields.memo ?? prev.memo,
    }));
  }

  return (
    <div className="flex flex-col gap-4">
      <SlipExtract onFill={handleFill} />
      <CaseForm action={action} customers={customers} initial={initial} />
    </div>
  );
}
