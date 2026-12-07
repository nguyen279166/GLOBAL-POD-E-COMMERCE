import { Footer } from "@/components/storefront/footer";
import { Navbar } from "@/components/storefront/navbar";
import { Toaster } from "@/components/ui/toast";
import { storeConfig } from "@/lib/env";

export const dynamic = "force-dynamic";

export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen flex-col"><a href="#main" className="sr-only focus:not-sr-only focus:p-4">Skip to content</a><Navbar name={storeConfig().name} /><main id="main" className="flex-1">{children}</main><Footer /><Toaster theme="light" /></div>;
}
