"use client";
import { PublicFrame } from "@/components/public/PublicFrame";
import { Button } from "@/components/ui/Button";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <PublicFrame>
      <main className="space-y-4" role="alert">
        <h1 className="text-[28px] font-bold leading-[34px]">Something went wrong on our side</h1>
        <p>Your saved data is safe. Try again in a moment.</p>
        <Button onClick={reset}>Try again</Button>
      </main>
    </PublicFrame>
  );
}
