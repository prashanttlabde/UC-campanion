import { PublicFrame } from "@/components/public/PublicFrame";
import { copy } from "@/lib/copy";

export const metadata = { title: "About · Cover Companion" };

export default function About() {
  return (
    <PublicFrame>
      <main className="space-y-6">
        <h1 className="text-[28px] font-bold leading-[34px]">About this concept</h1>
        <p>
          Cover Companion is a concept for a product-management fellowship case study about repeat
          bookings for home services. {copy.independence}
        </p>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">What it does</h2>
          <ul className="list-disc space-y-1 pl-6">
            <li>Shows how many days of warranty are left on a service you log.</li>
            <li>Keeps a history and notes for each appliance or area.</li>
            <li>
              Helps you work out next steps and write a short summary when something goes wrong.
            </li>
          </ul>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">What it doesn&apos;t do</h2>
          <ul className="list-disc space-y-1 pl-6">
            <li>It never books a service and never contacts anyone for you.</li>
            <li>It never recommends a service or product you didn&apos;t ask about.</li>
            <li>It doesn&apos;t give prices, discounts or pricing advice.</li>
            <li>
              It doesn&apos;t invent policies, phone numbers or warranty lengths. If it doesn&apos;t
              know, it says so.
            </li>
            <li>It doesn&apos;t ask for your name, phone, email, address or booking ID.</li>
          </ul>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Sources</h2>
          <p>
            Policy lines come only from a short list of public pages, each shown with its source and
            the date it was checked. They vary by service and city, so always check what your
            booking shows.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">AI disclosure</h2>
          <p>{copy.aiDisclaimer}</p>
          <p>{copy.builtWith}</p>
        </section>
      </main>
    </PublicFrame>
  );
}
