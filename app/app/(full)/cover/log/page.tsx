import { BackHeader } from "@/components/shell/PageHeader";
import { ServiceForm } from "@/components/cover/ServiceForm";
import { emptyInitial } from "@/lib/cover/formDefaults";
import { getWorkspace } from "@/lib/session";
import { listAppliances } from "@/lib/db/queries/appliances";
import { copy } from "@/lib/copy";

export const dynamic = "force-dynamic";

export default async function LogPage() {
  const ws = await getWorkspace();
  const appliances = ws ? await listAppliances(ws.id) : [];
  return (
    <>
      <BackHeader title={copy.log.title} href="/app/cover" />
      <ServiceForm
        appliances={appliances.map((a) => ({ id: a.id, label: a.label, category: a.category }))}
        initial={emptyInitial()}
      />
    </>
  );
}
