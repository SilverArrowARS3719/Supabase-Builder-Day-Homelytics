import { AppFrame } from "@/components/app/AppFrame";

export default function ChildLayout({ children }: { children: React.ReactNode }) {
  return <AppFrame role="child">{children}</AppFrame>;
}
