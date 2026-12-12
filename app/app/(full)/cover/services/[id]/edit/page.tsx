import { notFound } from "next/navigation";
import { BackHeader } from "@/components/shell/PageHeader";
import { ServiceForm } from "@/components/cover/ServiceForm";
import { getWorkspace } from "@/lib/session";
import { listAppliances } from "@/lib/db/queries/appliances";
import { getServiceById } from "@/lib/db/queries/services";
import { IdSchema } from "@/lib/validation/service";
import { CategorySchema } from "@/lib/validation/enums";
import { copy } from "@/lib/copy";

export const dynamic = "force-dynamic";

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ws = await getWorkspace();
  if (!ws || !IdSchema.safeParse(id).success) notFound();
  const service = await getServiceById(ws.id, id);
  if (!service) notFound();
  const appliances = await listAppliances(ws.id);
  const current = appliances.find((a) => a.id === service.applianceId);
  return (
    <>
      <BackHeader title={copy.log.editTitle} href="/app/cover" />
      <ServiceForm
        serviceId={service.id}
        appliances={appliances.map((a) => ({ id: a.id, label: a.label, category: a.category }))}
        initial={{
          category: CategorySchema.parse(service.category),
          applianceLabel: current?.label ?? "",
          serviceDate: service.serviceDate,
          workDone: service.workDone,
          parts: service.parts ?? "",
          amountPaid: service.amountPaid ?? "",
          warrantyDays: service.warrantyDays,
          proFirstName: service.proFirstName ?? "",
        }}
      />
    </>
  );
}
