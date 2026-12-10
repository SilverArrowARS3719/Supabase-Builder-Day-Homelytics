import { AppFrame } from "@/components/app/AppFrame";

export default function ParentLayout({ children }: { children: React.ReactNode }) {
  return <AppFrame role="parent">{children}</AppFrame>;
}
