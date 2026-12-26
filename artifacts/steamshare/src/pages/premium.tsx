import { Layout } from "@/components/layout";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Coins, Crown, Star, Zap, Palette, Shield, ThumbsUp, MessageSquare, CheckCircle2, Gift, Award, Sparkles, CircleDot, Lock } from "lucide-react";
import { Link } from "wouter";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const PAYMENT_PAGE_URL = "https://premium.steamfamily.xyz/";

interface Pricing {
  premiumPointsPrice: number;
  premiumUsdCents: number;
  proUsdCents: number;
  discountPercent: number;
  basicColors: string[];
  proContactUrl: string;
}

function formatUsd(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export default function Premium() {
  const { data: me } = useGetMe();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [buying, setBuying] = useState(false);
  const [mobileTab, setMobileTab] = useState<"premium" | "pro">("premium");

  const { data: pricing } = useQuery<Pricing>({
    queryKey: ["/api/premium/pricing"],
    queryFn: async () => {
      const res = await fetch("/api/premium/pricing");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: status, refetch: refetchStatus } = useQuery({
    queryKey: ["/api/premium/status"],
    queryFn: async () => {
      const res = await fetch("/api/premium/status", { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!me,
  });

  const handleBuyWithPoints = async () => {
    if (!me) return;
    setBuying(true);
    try {
      const res = await fetch("/api/premium/buy-points", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        throw new Error(e.error || "Purchase failed");
      }
      toast({ title: "Premium activated!", description: "Your Premium subscription is now active for 30 days." });
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      refetchStatus();
    } catch (e: any) {
      toast({ title: "Purchase failed", description: e.message, variant: "destructive" });
    } finally {
      setBuying(false);
    }
  };

  const discount = pricing?.discountPercent ?? 0;

  function OriginalPrice({ cents }: { cents: number }) {
    if (!discount || discount <= 0) return null;
    const original = Math.round(cents / (1 - discount / 100));
    return (
      <span className="text-red-500 line-through text-sm mr-1">{formatUsd(original)}</span>
    );
  }

  const tierActive = status?.isActive ? status.tier : null;

  return (
    <Layout>
      <div className="premium-page container mx-auto px-4 py-10 max-w-4xl space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex flex-col items-center gap-1 mb-3 sm:flex-row sm:justify-center sm:gap-2">
            <Crown className="h-9 w-9 gold-icon shrink-0" />
            <h1 className="text-3xl font-black gold-text">Premium Membership</h1>
          </div>
          <p className="text-muted-foreground max-w-lg mx-auto">
            Unlock exclusive perks, stand out with custom name colors and badges, and enjoy an enhanced experience.
          </p>
          {discount > 0 && (
            <Badge className="bg-red-600/20 text-red-400 border-red-600/30 text-sm px-3 py-1">
              🎉 {discount}% OFF — Limited Time Discount!
            </Badge>
          )}
        </div>

        {/* Current Status */}
        {me && status?.isActive && (
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-yellow-400 shrink-0" />
            <div>
              <p className="font-semibold text-yellow-300">
                {tierActive === "pro" ? "Pro" : "Premium"} Active
              </p>
              <p className="text-xs text-muted-foreground">
                Expires {status.expiresAt ? new Date(status.expiresAt).toLocaleDateString() : "—"}
              </p>
            </div>
            <Link href="/edit-profile" className="ml-auto">
              <Button size="sm" variant="outline" className="border-yellow-500/30 text-yellow-300 hover:bg-yellow-500/10">
                Customize
              </Button>
            </Link>
          </div>
        )}

        {/* Mobile tab switcher — hidden on md+ where both cards show side by side */}
        <div className="flex md:hidden bg-card border border-border rounded-xl p-1 gap-1">
          <button
            onClick={() => setMobileTab("premium")}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all ${mobileTab === "premium" ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/40" : "text-muted-foreground hover:text-foreground"}`}
          >
            <img src="/badge-gold.png" alt="" className="w-4 h-4" />
            <span style={mobileTab === "premium" ? {color:"#ffd700"} : {}}>Premium</span>
          </button>
          <button
            onClick={() => setMobileTab("pro")}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all ${mobileTab === "pro" ? "bg-blue-500/20 border border-blue-500/40" : "text-muted-foreground hover:text-foreground"}`}
          >
            <img src="/badge-vip.png" alt="" className="w-4 h-4" />
            <span className={mobileTab === "pro" ? "gold-text" : ""}>Pro</span>
          </button>
        </div>

        {/* Tier Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

          {/* Premium Card */}
          <div className={`bg-card border rounded-2xl p-6 space-y-5 flex flex-col ${mobileTab !== "premium" ? "hidden md:flex" : ""} ${tierActive === "premium" ? "border-yellow-500/50" : "border-border"}`}>
            <div className="flex items-center gap-3">
              <img src="/badge-gold.png" alt="Premium" className="w-10 h-10" />
              <div>
                <h2 className="text-xl font-black" style={{color:"#ffd700"}}>Premium</h2>
                <p className="text-xs text-muted-foreground">Buy with points or USD</p>
              </div>
              {tierActive === "premium" && (
                <Badge className="ml-auto bg-yellow-600/20 text-yellow-400 border-yellow-600/30">Active</Badge>
              )}
            </div>

            {/* Pricing */}
            <div className="space-y-2">
              {pricing ? (
                <>
                  <div className="flex items-center gap-2">
                    <Coins className="h-4 w-4 text-primary shrink-0" />
                    <span className="font-bold text-primary text-lg">{pricing.premiumPointsPrice} pts</span>
                    <span className="text-xs font-semibold gold-text">/ month</span>
                  </div>
                  {pricing.premiumUsdCents > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground text-sm">or</span>
                      <OriginalPrice cents={pricing.premiumUsdCents} />
                      <span className="font-bold text-lg">{formatUsd(pricing.premiumUsdCents)}</span>
                      <span className="text-xs font-semibold gold-text">/ month</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="h-12 bg-secondary animate-pulse rounded" />
              )}
            </div>

            {/* Features */}
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">What you get</p>
              <ul className="space-y-2">
                <FeatureItem icon={<Award className="h-4 w-4 text-yellow-400" />} text="2 badges to choose from" />
                <FeatureItem icon={<Palette className="h-4 w-4 text-pink-400" />} text="Custom name color" />
              </ul>
            </div>

            {/* CTA */}
            <div className="mt-auto">
              {me ? (
                tierActive === "premium" || tierActive === "pro" ? (
                  <Button disabled className="w-full" variant="outline">
                    Already Active
                  </Button>
                ) : (
                  <div className="space-y-2">
                    <Button
                      className="w-full bg-yellow-500 hover:bg-yellow-600 text-black font-bold"
                      onClick={handleBuyWithPoints}
                      disabled={buying || !pricing || (me as any).points < (pricing?.premiumPointsPrice ?? 9999)}
                    >
                      {buying ? "Processing..." : `Buy with ${pricing?.premiumPointsPrice ?? "..."} pts`}
                    </Button>
                    <a href={PAYMENT_PAGE_URL} target="_blank" rel="noopener noreferrer" className="block">
                      <Button variant="outline" className="w-full">Other payment methods</Button>
                    </a>
                  </div>
                )
              ) : (
                <div className="space-y-2">
                  <Link href="/login">
                    <Button className="w-full bg-yellow-500 hover:bg-yellow-600 text-black font-bold">
                      Login to Subscribe
                    </Button>
                  </Link>
                  <a href={PAYMENT_PAGE_URL} target="_blank" rel="noopener noreferrer" className="block">
                    <Button variant="outline" className="w-full">Other payment methods</Button>
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Pro Card */}
          <div className={`bg-card border rounded-2xl p-6 space-y-5 relative overflow-hidden flex flex-col ${mobileTab !== "pro" ? "hidden md:flex" : ""} ${tierActive === "pro" ? "border-blue-500/50" : "border-border"}`}>

            <div className="flex items-center gap-3">
              <img src="/badge-vip.png" alt="Pro VIP" className="w-10 h-10" />
              <div>
                <h2 className="text-xl font-black gold-text">Pro</h2>
                <p className="text-xs text-muted-foreground">All Premium features + more</p>
              </div>
              {tierActive === "pro" && (
                <Badge className="ml-auto bg-blue-600/20 text-blue-400 border-blue-600/30">Active</Badge>
              )}
            </div>

            {/* Pricing */}
            <div className="space-y-2">
              {pricing ? (
                <div className="flex items-center gap-2">
                  <OriginalPrice cents={pricing.proUsdCents} />
                  <span className="font-bold text-lg">{formatUsd(pricing.proUsdCents)}</span>
                  <span className="text-xs font-semibold gold-text">/ year</span>
                </div>
              ) : (
                <div className="h-8 bg-secondary animate-pulse rounded" />
              )}
            </div>

            {/* Features */}
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Everything in Premium, plus</p>
              <ul className="space-y-2">
                <FeatureItem icon={<Award className="h-4 w-4 text-blue-400" />} text="8 badges to choose from + custom badge" />
                <FeatureItem icon={<Sparkles className="h-4 w-4 text-purple-400" />} text={<span className="aurora-text">Animated name colors</span>} />
                <FeatureItem icon={<Coins className="h-4 w-4 text-yellow-400" />} text="You get 1000 points" />
                <FeatureItem icon={<ThumbsUp className="h-4 w-4 text-blue-400" />} text="Bypass like restrictions" />
                <FeatureItem icon={<MessageSquare className="h-4 w-4 text-blue-400" />} text="Bypass reply restrictions" />
                <FeatureItem icon={<Lock className="h-4 w-4 text-blue-400" />} text="Access VIP content" />
              </ul>
            </div>

            {/* CTA */}
            <div className="mt-auto">
              {me ? (
                tierActive === "pro" ? (
                  <Button disabled className="w-full" variant="outline">Already Active</Button>
                ) : (
                  <a href={PAYMENT_PAGE_URL} target="_blank" rel="noopener noreferrer" className="block">
                    <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold">
                      Buy Pro
                    </Button>
                  </a>
                )
              ) : (
                <a href={PAYMENT_PAGE_URL} target="_blank" rel="noopener noreferrer" className="block">
                  <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold">
                    Choose Payment Method
                  </Button>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Redeem Code */}
        <RedeemCodeBox me={me} status={status} onSuccess={() => { queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() }); refetchStatus(); }} />

        {/* Feature comparison note */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <h3 className="font-bold text-sm">How badges & colors work</h3>
          <p className="text-sm text-muted-foreground">
            Once subscribed, go to <Link href="/edit-profile" className="text-primary hover:underline">Edit Profile</Link> to pick your name color and badge.
            Your badge and name color will appear next to your name on all account posts, comments, and your profile page.
          </p>
          <p className="text-sm text-muted-foreground">
            Subscriptions are <strong className="text-foreground">yearly</strong> and must be renewed each year. If your subscription expires, your name color and badge will be hidden until you renew.
          </p>
        </div>
      </div>
    </Layout>
  );
}

function RedeemCodeBox({ me, status, onSuccess }: { me: any; status: any; onSuccess: () => void }) {
  const { toast } = useToast();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const doRedeem = async () => {
    if (!code.trim()) return;
    setLoading(true);
    setSuccessMessage("");
    try {
      const res = await fetch("/api/premium/redeem", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to redeem");
      const message = data.message || "Your subscription has been activated successfully.";
      setSuccessMessage(message);
      toast({ title: "🎉 Code redeemed!", description: message });
      setCode("");
      onSuccess();
    } catch (e: any) {
      toast({ title: "Redeem failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleRedeem = () => {
    if (!code.trim()) return;
    if (status?.isActive) {
      setConfirmOpen(true);
    } else {
      doRedeem();
    }
  };

  const currentTierLabel = status?.tier === "pro" ? "Pro" : "Premium";
  const expiryLabel = status?.expiresAt ? new Date(status.expiresAt).toLocaleDateString() : "";

  return (
    <>
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace current subscription?</AlertDialogTitle>
            <AlertDialogDescription>
              You have an active <strong>{currentTierLabel}</strong> subscription
              {expiryLabel ? ` (expires ${expiryLabel})` : ""}. Redeeming a new code will
              replace your current subscription — any remaining days on a different tier will be
              lost. Are you sure you want to continue?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setConfirmOpen(false); doRedeem(); }}>
              Yes, redeem anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-3">
          <Gift className="h-6 w-6 text-primary" />
          <div>
            <h2 className="text-lg font-black">Redeem a Code</h2>
            <p className="text-xs text-muted-foreground">Have a premium code? Enter it below to activate your subscription.</p>
          </div>
        </div>
        {me ? (
          <>
            {successMessage && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-2 text-sm text-green-400"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}
            <div className="flex gap-2">
              <Input
                placeholder="Enter code (e.g. XXXX-XXXX-XXXX)"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setSuccessMessage("");
                }}
                className="font-mono tracking-widest flex-1"
                onKeyDown={(e) => e.key === "Enter" && handleRedeem()}
              />
              <Button onClick={handleRedeem} disabled={loading || !code.trim()} className="shrink-0">
                {loading ? "Redeeming..." : "Redeem"}
              </Button>
            </div>
          </>
        ) : (
          <Link href="/login">
            <Button variant="outline" className="w-full">Log in to redeem a code</Button>
          </Link>
        )}
      </div>
    </>
  );
}

function FeatureItem({ icon, text }: { icon: React.ReactNode; text: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2 text-sm">
      <span className="shrink-0">{icon}</span>
      <span>{text}</span>
    </li>
  );
}
