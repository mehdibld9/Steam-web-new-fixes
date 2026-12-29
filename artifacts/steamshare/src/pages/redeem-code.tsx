import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { TurnstileWidget } from "@/components/turnstile-widget";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Gift } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";

export default function RedeemCode() {
  const { data: user } = useGetMe();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  const { data: status } = useQuery({
    queryKey: ["/api/premium/status"],
    queryFn: async () => {
      const response = await fetch("/api/premium/status", { credentials: "include" });
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!user,
  });

  const redeem = async () => {
    if (!code.trim()) return;
    if (!turnstileToken) {
      toast({
        title: "Complete bot verification",
        description: "Please complete the check and try again.",
        variant: "destructive",
      });
      return;
    }
    const captchaToken = turnstileToken;
    setTurnstileToken("");
    setTurnstileResetKey((current) => current + 1);
    setLoading(true);
    setSuccessMessage("");
    try {
      const response = await fetch("/api/premium/redeem", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim(), turnstileToken: captchaToken }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to redeem code.");

      const message = data.message || "Your subscription has been activated.";
      setSuccessMessage(message);
      setCode("");
      toast({ title: "Code redeemed!", description: message });
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      queryClient.invalidateQueries({ queryKey: ["/api/premium/status"] });
    } catch (error) {
      toast({
        title: "Redeem failed",
        description: error instanceof Error ? error.message : "Failed to redeem code.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRedeem = () => {
    if (!code.trim()) return;
    if (status?.isActive) {
      setConfirmOpen(true);
    } else {
      void redeem();
    }
  };

  const activeTier = status?.tier === "pro" ? "Pro" : "Premium";
  const expiresAt = status?.expiresAt
    ? new Date(status.expiresAt).toLocaleDateString()
    : "";

  return (
    <Layout>
      <main className="container mx-auto max-w-xl space-y-6 px-4 py-10">
        <Link
          href="/premium"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Premium
        </Link>

        <header className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Gift className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-black">Redeem a Subscription Code</h1>
          <p className="text-sm text-muted-foreground">
            Enter a Premium or Pro code to activate your subscription.
          </p>
        </header>

        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          {user ? (
            <div className="space-y-4">
              {successMessage && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-2 text-sm text-green-400"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}
              <label htmlFor="subscription-code" className="block text-sm font-medium">
                Subscription code
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="subscription-code"
                  autoComplete="off"
                  placeholder="XXXX-XXXX-XXXX"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value.toUpperCase());
                    setSuccessMessage("");
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") handleRedeem();
                  }}
                  className="font-mono tracking-widest"
                />
                <Button onClick={handleRedeem} disabled={loading || !code.trim() || !turnstileToken}>
                  {loading ? "Redeeming..." : "Redeem"}
                </Button>
              </div>
              <TurnstileWidget
                key={turnstileResetKey}
                action="redeem"
                onToken={setTurnstileToken}
              />
            </div>
          ) : (
            <div className="space-y-3 text-center">
              <p className="text-sm text-muted-foreground">Log in to redeem a subscription code.</p>
              <Link href="/login">
                <Button variant="outline" className="w-full">Log in</Button>
              </Link>
            </div>
          )}
        </section>

        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Replace current subscription?</AlertDialogTitle>
              <AlertDialogDescription>
                You have an active <strong>{activeTier}</strong> subscription
                {expiresAt ? ` (expires ${expiresAt})` : ""}. Redeeming a code starts a new subscription
                from today, so any remaining days on your current subscription will be lost.
                Are you sure you want to continue?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => {
                setConfirmOpen(false);
                void redeem();
              }}>
                Yes, redeem code
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
    </Layout>
  );
}
