"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { Field, Input } from "@/components/ui/Field";
import { Stepper } from "@/components/ui/Stepper";
import { Textarea } from "@/components/ui/Textarea";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useToast } from "@/components/ui/Toast";
import { addDays, istToday } from "@/lib/cover";
import type { ServiceFormInitial } from "@/lib/cover/formDefaults";
import { copy } from "@/lib/copy";
import { createService, updateService } from "@/lib/actions/services";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/lib/validation/enums";
import { ServiceInputSchema } from "@/lib/validation/service";

export type { ServiceFormInitial };
export type ApplianceOption = { id: string; label: string; category: string };

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="flex items-center gap-1.5 text-sm font-semibold text-attention"
    >
      <AlertCircle size={16} aria-hidden="true" />
      {message}
    </p>
  );
}

export function ServiceForm({
  appliances,
  initial,
  serviceId,
}: {
  appliances: ApplianceOption[];
  initial: ServiceFormInitial;
  serviceId?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [v, setV] = useState(initial);
  const [warrantyUnknown, setWarrantyUnknown] = useState(initial.warrantyDays === null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [tab, setTab] = useState<"fill" | "paste">("fill");
  const [pasteText, setPasteText] = useState("");
  const [reading, setReading] = useState(false);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [filled, setFilled] = useState<string[]>([]);
  const [readNote, setReadNote] = useState<string | null>(null);

  async function readIt() {
    setPasteError(null);
    setReading(true);
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: pasteText }),
      });
      const j = (await res.json()) as
        | { ok: true; data: { draft: Record<string, unknown>; capped: boolean } }
        | { ok: false; error: { message: string } };
      if (!j.ok) return setPasteError(j.error.message);
      const d = j.data.draft;
      const found: string[] = [];
      setV((p) => {
        const next = { ...p };
        if (
          typeof d.category === "string" &&
          (CATEGORIES as readonly string[]).includes(d.category)
        ) {
          next.category = d.category as Category;
          found.push("category");
        }
        if (typeof d.serviceDate === "string") {
          next.serviceDate = d.serviceDate;
          found.push("serviceDate");
        }
        if (typeof d.workDone === "string") {
          next.workDone = d.workDone;
          found.push("workDone");
        }
        if (typeof d.amountPaid === "number") {
          next.amountPaid = String(d.amountPaid);
          found.push("amountPaid");
        }
        if (typeof d.warrantyDays === "number") {
          next.warrantyDays = d.warrantyDays;
          found.push("warrantyDays");
        }
        return next;
      });
      if (typeof d.warrantyDays === "number") setWarrantyUnknown(false);
      setFilled(found);
      setReadNote(
        j.data.capped
          ? "Check these before saving. Anything we couldn't find is left empty. (Quick read only: the AI limit for today is used.)"
          : "Check these before saving. Anything we couldn't find is left empty.",
      );
      setPasteText(""); // raw pasted text is never kept
      setTab("fill");
    } catch {
      setPasteError("Something went wrong on our side. Your text is still here. Try again.");
    } finally {
      setReading(false);
    }
  }

  const set = <K extends keyof ServiceFormInitial>(k: K, val: ServiceFormInitial[K]) =>
    setV((p) => ({ ...p, [k]: val }));

  const matched = useMemo(
    () =>
      appliances.find((a) => a.label.toLowerCase() === v.applianceLabel.trim().toLowerCase()) ??
      null,
    [appliances, v.applianceLabel],
  );

  function build() {
    return {
      category: v.category ?? undefined,
      applianceId: matched?.id ?? null,
      applianceLabel: matched ? undefined : v.applianceLabel,
      serviceDate: v.serviceDate,
      workDone: v.workDone,
      parts: v.parts,
      amountPaid: v.amountPaid.trim() === "" ? null : Number(v.amountPaid),
      warrantyDays: warrantyUnknown ? null : v.warrantyDays,
      proFirstName: v.proFirstName,
      source: "form" as const,
    };
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const input = build();
    const parsed = ServiceInputSchema.safeParse(input);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      document.getElementById(`field-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    setErrors({});
    start(async () => {
      const r = serviceId
        ? await updateService(serviceId, input as never)
        : await createService(input as never);
      if (!r.ok) {
        setFormError(r.error.message);
        return;
      }
      toast(copy.cover.saved);
      router.push(`/app/cover?new=${r.data.id}`);
      router.refresh();
    });
  }

  const today = istToday();
  const describedBy = (k: string) => (errors[k] ? `field-${k}-error` : undefined);

  return (
    <form onSubmit={submit} noValidate className="space-y-5 px-4 pb-28 pt-4">
      <p className="rounded-xl bg-primary-soft p-3 text-sm text-ink">
        {copy.log.privacy} {copy.privacyNotice}
      </p>

      <SegmentedControl
        label="How to add it"
        value={tab}
        onChange={setTab}
        options={[
          { value: "fill", label: "Fill in" },
          { value: "paste", label: "Paste text" },
        ]}
      />

      {tab === "paste" ? (
        <div className="space-y-4">
          <p className="rounded-xl bg-primary-soft p-3 text-sm text-ink">
            We hide phone numbers, emails and booking IDs. Your pasted text isn&apos;t saved.
          </p>
          <Field
            label="Your booking confirmation or SMS"
            htmlFor="paste-text"
            error={pasteError ?? undefined}
          >
            <Textarea
              id="paste-text"
              maxLength={2000}
              className="min-h-48"
              placeholder="Paste your booking confirmation or SMS here"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
            />
          </Field>
          <Button className="w-full" disabled={reading || !pasteText.trim()} onClick={readIt}>
            {reading ? "Reading…" : "Read it for me"}
          </Button>
        </div>
      ) : null}

      <div className={tab === "paste" ? "hidden" : "space-y-5"}>
        {readNote ? (
          <p
            role="status"
            className="rounded-xl bg-primary-soft p-3 text-sm font-semibold text-ink"
          >
            {readNote}
          </p>
        ) : null}

        <div>
          <ChipGroup
            name="category"
            legend="Category"
            options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
            value={v.category}
            onChange={(c) => set("category", c)}
          />
          <FieldError id="field-category-error" message={errors.category && "Pick a category."} />
        </div>

        <Field
          label="Appliance or area"
          htmlFor="field-applianceLabel"
          error={errors.applianceLabel}
        >
          <Input
            id="field-applianceLabel"
            list="appliance-options"
            placeholder="e.g. Bedroom AC"
            maxLength={40}
            autoComplete="off"
            value={v.applianceLabel}
            aria-describedby={describedBy("applianceLabel")}
            aria-invalid={Boolean(errors.applianceLabel)}
            onChange={(e) => {
              set("applianceLabel", e.target.value);
              const m = appliances.find(
                (a) => a.label.toLowerCase() === e.target.value.trim().toLowerCase(),
              );
              if (m && !v.category) set("category", m.category as Category);
            }}
          />
          <datalist id="appliance-options">
            {appliances.map((a) => (
              <option key={a.id} value={a.label} />
            ))}
          </datalist>
        </Field>

        <Field
          label="Service date"
          htmlFor="field-serviceDate"
          error={errors.serviceDate}
          highlight={filled.includes("serviceDate")}
        >
          <Input
            id="field-serviceDate"
            type="date"
            value={v.serviceDate}
            min={addDays(today, -730)}
            max={today}
            aria-describedby={describedBy("serviceDate")}
            aria-invalid={Boolean(errors.serviceDate)}
            onChange={(e) => set("serviceDate", e.target.value)}
          />
        </Field>

        <Field
          label="What was done"
          htmlFor="field-workDone"
          error={errors.workDone}
          highlight={filled.includes("workDone")}
        >
          <Textarea
            id="field-workDone"
            maxLength={500}
            placeholder="e.g. Gas refill and filter clean"
            value={v.workDone}
            aria-describedby={describedBy("workDone")}
            aria-invalid={Boolean(errors.workDone)}
            onChange={(e) => set("workDone", e.target.value)}
          />
        </Field>

        <Field label="Parts replaced (optional)" htmlFor="field-parts" error={errors.parts}>
          <Input
            id="field-parts"
            maxLength={200}
            value={v.parts}
            aria-describedby={describedBy("parts")}
            onChange={(e) => set("parts", e.target.value)}
          />
        </Field>

        <Field
          label="Amount paid (optional)"
          htmlFor="field-amountPaid"
          error={errors.amountPaid}
          highlight={filled.includes("amountPaid")}
        >
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="text-base font-semibold text-ink">
              ₹
            </span>
            <Input
              id="field-amountPaid"
              inputMode="decimal"
              placeholder="0"
              value={v.amountPaid}
              aria-describedby={describedBy("amountPaid")}
              onChange={(e) => set("amountPaid", e.target.value.replace(/[^\d.]/g, ""))}
            />
          </div>
        </Field>

        <Field
          label="Warranty days on your booking"
          htmlFor="field-warrantyDays"
          hint="Check what your booking shows. If you can't find it, choose Don't know."
          error={errors.warrantyDays}
          highlight={filled.includes("warrantyDays")}
        >
          <div className="flex flex-wrap items-center gap-3">
            <Stepper
              id="field-warrantyDays"
              value={v.warrantyDays ?? 0}
              disabled={warrantyUnknown}
              onChange={(n) => set("warrantyDays", n)}
            />
            <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={warrantyUnknown}
                onChange={(e) => setWarrantyUnknown(e.target.checked)}
                className="h-5 w-5 accent-primary"
              />
              Don&apos;t know
            </label>
          </div>
        </Field>

        <Field
          label="Professional's first name (optional)"
          htmlFor="field-proFirstName"
          hint="Only the first name. Helps you ask for the same person."
          error={errors.proFirstName}
        >
          <Input
            id="field-proFirstName"
            maxLength={30}
            autoComplete="off"
            value={v.proFirstName}
            aria-describedby={describedBy("proFirstName")}
            onChange={(e) => set("proFirstName", e.target.value)}
          />
        </Field>
      </div>

      {formError ? (
        <p role="alert" className="flex items-center gap-1.5 text-sm font-semibold text-attention">
          <AlertCircle size={16} aria-hidden="true" />
          {formError}
        </p>
      ) : null}

      {tab === "fill" ? (
        <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[430px] border-t border-line bg-white p-4">
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? copy.log.saving : copy.log.save}
          </Button>
        </div>
      ) : null}
    </form>
  );
}
