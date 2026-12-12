import { BackHeader } from "@/components/shell/PageHeader";
import { HelpFlow } from "@/components/cover/HelpFlow";
import { getWorkspace } from "@/lib/session";
import { listServices } from "@/lib/db/queries/services";
import { formatDay } from "@/lib/cover";
import { hasEvent } from "@/lib/db/queries/events";

export const dynamic = "force-dynamic";

export default async function HelpPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>;
}) {
  const { service } = await searchParams;
  const ws = await getWorkspace();
  const services = ws ? (await listServices(ws.id)).slice(0, 8) : [];
  const showAfterCard = ws ? !(await hasEvent(ws.id, "confidence_after")) : true;
  const preselect = services.find((s) => s.id === service)?.id ?? null;
  return (
    <>
      <BackHeader title="Something went wrong" href="/app/cover" />
      <HelpFlow
        services={services.map((s) => ({
          id: s.id,
          label: `${s.applianceLabel ?? "Service"} · ${formatDay(s.serviceDate)}`,
          isSample: s.isSample,
        }))}
        preselect={preselect}
        showAfterCard={showAfterCard}
      />
    </>
  );
}
