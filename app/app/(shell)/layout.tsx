import { AppFrame } from "@/components/shell/AppFrame";

export default function ShellLayout({ children }: { children: React.ReactNode }) {
  return <AppFrame>{children}</AppFrame>;
}
