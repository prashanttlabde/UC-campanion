import { BackHeader } from "@/components/shell/PageHeader";
import { SettingsPanel } from "@/components/cover/SettingsPanel";
import { copy } from "@/lib/copy";

export default function SettingsPage() {
  return (
    <>
      <BackHeader title={copy.settings.title} href="/app/cover" />
      <main className="p-4">
        <SettingsPanel />
      </main>
    </>
  );
}
