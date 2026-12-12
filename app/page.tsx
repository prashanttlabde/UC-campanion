import { copy } from "@/lib/copy";

export default function Landing() {
  return (
    <main className="mx-auto max-w-120 p-6">
      <h1 className="text-3xl font-bold">{copy.brand}</h1>
      <p className="mt-4">{copy.independence}</p>
    </main>
  );
}
