import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Shield } from "lucide-react";
import { Link } from "wouter";
import { SiteSettingsTab } from "./admin";

export default function AdminSettings() {
  const { data: user, isLoading: userLoading } = useGetMe();

  if (userLoading) {
    return (
      <Layout>
        <div className="container mx-auto max-w-2xl px-4 py-10 space-y-4">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      </Layout>
    );
  }

  if (!user?.isAdmin) {
    return (
      <Layout>
        <div className="container mx-auto max-w-2xl px-4 py-20 text-center">
          <h1 className="text-2xl font-bold mb-2">Admin access required</h1>
          <p className="text-muted-foreground mb-6">
            These settings are available to administrators only.
          </p>
          <Link href="/">
            <Button variant="outline">Back to home</Button>
          </Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <main className="container mx-auto max-w-2xl px-4 py-10 space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>

        <div>
          <h1 className="text-2xl font-black flex items-center gap-2">
            <Shield className="h-6 w-6 text-primary" />
            Website Settings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage website behavior, contact details, rewards, email, ads, and security settings.
          </p>
        </div>

        <SiteSettingsTab />
      </main>
    </Layout>
  );
}
