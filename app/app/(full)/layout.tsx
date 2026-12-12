import { AppFrame } from "@/components/shell/AppFrame";

export default function FullLayout({ children }: { children: React.ReactNode }) {
  return <AppFrame tabs={false}>{children}</AppFrame>;
}
