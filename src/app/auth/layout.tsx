import { SiteShell } from "@/components/landing/SiteShell";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
