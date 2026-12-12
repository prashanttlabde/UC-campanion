import { PublicFrame } from "@/components/public/PublicFrame";
import { copy } from "@/lib/copy";

export const metadata = { title: "Privacy · Cover Companion" };

export default function Privacy() {
  return (
    <PublicFrame>
      <main className="space-y-6">
        <h1 className="text-[28px] font-bold leading-[34px]">Privacy</h1>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">What is stored</h2>
          <p>
            Only what you type: service dates, what was done, parts, optional amount, warranty days,
            a professional&apos;s first name, your home notes, and the help cases you create. A
            random workspace id and a secret cookie (stored as a hash) link it to your device.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">What is not stored</h2>
          <p>
            No login, name, phone number, email, address or booking ID. Text you paste to fill a
            form is never saved. {copy.privacyNotice}
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Masking</h2>
          <p>
            Before any text is saved or sent to an AI model, long numbers, emails and ID-like codes
            are replaced with a placeholder.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Deleting your data</h2>
          <p>
            In Settings, &quot;Delete all my data&quot; removes everything for your workspace at
            once. Workspaces that haven&apos;t been opened for 90 days are deleted automatically.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Anonymous measurement</h2>
          <p>
            We count simple events (for example, that a service was logged) without any of your
            text, to learn whether the concept is useful.
          </p>
        </section>
      </main>
    </PublicFrame>
  );
}
