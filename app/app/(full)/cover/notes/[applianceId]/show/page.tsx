import Link from "next/link";
import { notFound } from "next/navigation";
import { X } from "lucide-react";
import { WakeLock } from "@/components/cover/WakeLock";
import { getWorkspace } from "@/lib/session";
import { getApplianceById } from "@/lib/db/queries/appliances";
import { listServicesForAppliance } from "@/lib/db/queries/services";
import { listNotes } from "@/lib/db/queries/homeNotes";
import { logEvent } from "@/lib/events";
import { IdSchema } from "@/lib/validation/service";
import { formatDay } from "@/lib/cover";
import { copy } from "@/lib/copy";

export const dynamic = "force-dynamic";

export default async function ShowView({ params }: { params: Promise<{ applianceId: string }> }) {
  const { applianceId } = await params;
  const ws = await getWorkspace();
  if (!ws || !IdSchema.safeParse(applianceId).success) notFound();
  const appliance = await getApplianceById(ws.id, applianceId);
  if (!appliance) notFound();
  const [services, notes] = await Promise.all([
    listServicesForAppliance(ws.id, appliance.id),
    listNotes(ws.id, appliance.id),
  ]);
  await logEvent(ws.id, "home_show_opened");
  const last = services[0];
  return (
    <main className="min-h-[calc(100dvh-28px)] bg-white p-5 text-2xl leading-9 text-ink">
      <WakeLock />
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-[32px] font-bold leading-10">{appliance.label}</h1>
        <Link
          href={`/app/cover/notes/${appliance.id}`}
          aria-label="Close"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-line"
        >
          <X size={28} strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>

      {last ? (
        <section className="mt-6 space-y-2" aria-labelledby="last">
          <h2 id="last" className="text-xl font-semibold text-muted">
            Last service · {formatDay(last.serviceDate)}
          </h2>
          <p>{last.workDone}</p>
          {last.parts ? <p>Parts replaced: {last.parts}</p> : null}
          {last.proFirstName ? <p>Done by: {last.proFirstName}</p> : null}
        </section>
      ) : null}

      {notes.length ? (
        <section className="mt-6" aria-labelledby="n">
          <h2 id="n" className="text-xl font-semibold text-muted">
            Notes
          </h2>
          <ul className="mt-2 list-disc space-y-2 pl-7">
            {notes.map((n) => (
              <li key={n.id}>{n.body}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="mt-10 text-base text-muted">{copy.notes.showFooter}</p>
    </main>
  );
}
