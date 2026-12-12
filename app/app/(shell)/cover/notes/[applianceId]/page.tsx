import Link from "next/link";
import { notFound } from "next/navigation";
import { BackHeader } from "@/components/shell/PageHeader";
import { Timeline } from "@/components/cover/Timeline";
import { NotesPanel } from "@/components/cover/NotesPanel";
import { buttonClass } from "@/components/ui/Button";
import { getWorkspace } from "@/lib/session";
import { getApplianceById } from "@/lib/db/queries/appliances";
import { listServicesForAppliance } from "@/lib/db/queries/services";
import { listNotes } from "@/lib/db/queries/homeNotes";
import { IdSchema } from "@/lib/validation/service";
import { copy } from "@/lib/copy";

export const dynamic = "force-dynamic";

export default async function ApplianceNotes({
  params,
}: {
  params: Promise<{ applianceId: string }>;
}) {
  const { applianceId } = await params;
  const ws = await getWorkspace();
  if (!ws || !IdSchema.safeParse(applianceId).success) notFound();
  const appliance = await getApplianceById(ws.id, applianceId);
  if (!appliance) notFound();
  const [services, notes] = await Promise.all([
    listServicesForAppliance(ws.id, appliance.id),
    listNotes(ws.id, appliance.id),
  ]);
  return (
    <>
      <BackHeader title={appliance.label} href="/app/cover/notes" />
      <main className="space-y-6 p-4">
        <Link
          href={`/app/cover/notes/${appliance.id}/show`}
          className={buttonClass("primary", "w-full")}
        >
          {copy.notes.show}
        </Link>
        <section aria-labelledby="timeline">
          <h2 id="timeline" className="mb-3 text-xl font-semibold">
            Service history
          </h2>
          <Timeline items={services} />
        </section>
        <section aria-labelledby="notes">
          <h2 id="notes" className="mb-3 text-xl font-semibold">
            Notes
          </h2>
          <NotesPanel
            applianceId={appliance.id}
            notes={notes.map((n) => ({ id: n.id, body: n.body }))}
          />
        </section>
      </main>
    </>
  );
}
