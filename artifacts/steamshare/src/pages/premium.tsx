import { Layout } from "@/components/layout";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Coins, Crown, Star, Zap, Palette, Shield, ThumbsUp, MessageSquare, CheckCircle2, Gift, Award, Sparkles, CircleDot, Lock } from "lucide-react";
import { Link } from "wouter";

interface Pricing {
  premiumPointsPrice: number;
  premiumUsdCents: number;
  pro3MonthUsdCents: number;
  pro6MonthUsdCents: number;
  pro12MonthUsdCents: number;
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
      <div className="premium-page container mx-auto max-w-screen-2xl space-y-4 px-4 py-4 lg:min-h-[calc(100vh_-_3.5rem)] lg:flex lg:flex-col lg:justify-center">
        {/* Header */}
        <div className="space-y-1 text-center lg:flex lg:items-center lg:justify-between lg:text-left">
          <div className="flex flex-col items-center gap-1 sm:flex-row sm:justify-center sm:gap-2 lg:justify-start">
            <Crown className="h-9 w-9 gold-icon shrink-0" />
            <h1 className="text-3xl font-black gold-text">Premium Membership</h1>
          </div>
          <p className="mx-auto max-w-lg text-sm text-muted-foreground lg:mx-0">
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
          <div className="flex items-center gap-3 rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-3">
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
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

          {/* Premium Card */}
          <div className={`flex flex-col space-y-4 rounded-2xl border bg-card p-4 lg:p-5 ${mobileTab !== "premium" ? "hidden md:flex" : ""} ${tierActive === "premium" ? "border-yellow-500/50" : "border-border"}`}>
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
                  </div>
                )
              ) : (
                <div>
                  <Link href="/login">
                    <Button className="w-full bg-yellow-500 hover:bg-yellow-600 text-black font-bold">
                      Login to Subscribe
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Pro Card */}
          <div className={`relative flex flex-col space-y-4 overflow-hidden rounded-2xl border bg-card p-4 lg:p-5 ${mobileTab !== "pro" ? "hidden md:flex" : ""} ${tierActive === "pro" ? "border-blue-500/50" : "border-border"}`}>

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
            <div className="grid gap-2 sm:grid-cols-3">
              {pricing ? (
                [
                  { label: "3 months", cents: pricing.pro3MonthUsdCents, points: 450 },
                  { label: "6 months", cents: pricing.pro6MonthUsdCents, points: 950 },
                  { label: "1 year", cents: pricing.pro12MonthUsdCents, points: 2000 },
                ].map((plan) => (
                  <div key={plan.label} className="flex items-center justify-between gap-3 rounded-lg bg-muted/30 px-3 py-2 sm:flex-col sm:items-start sm:justify-center">
                    <div className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">{plan.label}</span>
                      <span className="text-xs text-muted-foreground">+ {plan.points} lifetime pts</span>
                    </div>
                    <span className="flex shrink-0 flex-col items-end leading-tight sm:items-start">
                      <OriginalPrice cents={plan.cents} />
                      <span className="font-bold">{formatUsd(plan.cents)}</span>
                    </span>
                  </div>
                ))
              ) : (
                <div className="h-28 bg-secondary animate-pulse rounded" />
              )}
            </div>

            {/* Features */}
            <div className="hidden space-y-3 sm:block">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Everything in Premium, plus</p>
              <ul className="space-y-2">
                <FeatureItem icon={<Award className="h-4 w-4 text-blue-400" />} text="8 badges to choose from + custom badge" />
                <FeatureItem icon={<Sparkles className="h-4 w-4 text-purple-400" />} text={<span className="aurora-text">Animated name colors</span>} />
                <FeatureItem icon={<Coins className="h-4 w-4 text-yellow-400" />} text="Earn 450 / 950 / 2,000 lifetime points depending on plan" />
                <FeatureItem icon={<ThumbsUp className="h-4 w-4 text-blue-400" />} text="Bypass like restrictions" />
                <FeatureItem icon={<MessageSquare className="h-4 w-4 text-blue-400" />} text="Bypass reply restrictions" />
                <FeatureItem icon={<Lock className="h-4 w-4 text-blue-400" />} text="Access VIP content" />
              </ul>
            </div>
            <p className="text-sm text-muted-foreground sm:hidden">
              Includes Premium benefits, advanced badges and colors, VIP access, and plan-based lifetime points.
            </p>

            {/* CTA */}
            <div className="mt-auto">
              {me ? (
                <div className="space-y-2 lg:grid lg:grid-cols-3 lg:gap-2 lg:space-y-0">
                  {[
                    { label: "3 months", term: "3-months", cents: pricing?.pro3MonthUsdCents },
                    { label: "6 months", term: "6-months", cents: pricing?.pro6MonthUsdCents },
                    { label: "1 year", term: "1-year", cents: pricing?.pro12MonthUsdCents },
                  ].map((plan) => (
                    <Link key={plan.term} href={`/checkout?plan=pro&term=${plan.term}`}>
                      <Button className="w-full justify-between bg-blue-600 font-bold text-white hover:bg-blue-700">
                        <span>{plan.label}</span>
                        <span>{plan.cents == null ? "..." : formatUsd(plan.cents)}</span>
                      </Button>
                    </Link>
                  ))}
                  <p className="hidden pt-1 text-xs text-muted-foreground sm:block lg:col-span-3">
                    Paste the one-time reference into your Ko-fi order message for automatic activation.
                  </p>
                </div>
              ) : (
                <Link href="/login">
                  <Button className="w-full bg-blue-600 font-bold text-white hover:bg-blue-700">
                    Log in to buy Pro
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row">
            <div className="flex items-center gap-3">
              <Gift className="h-6 w-6 text-primary" />
              <div>
                <h2 className="font-bold">Have a Premium or Pro code?</h2>
                <p className="text-sm text-muted-foreground">Redeem your subscription code on its own page.</p>
              </div>
            </div>
            <Link href="/redeem">
              <Button variant="outline">Redeem a Code</Button>
            </Link>
          </div>

          {/* Feature comparison note */}
          <div className="hidden space-y-3 rounded-xl border border-border bg-card p-4 lg:block">
            <h3 className="font-bold text-sm">How badges & colors work</h3>
            <p className="text-sm text-muted-foreground">
              Once subscribed, go to <Link href="/edit-profile" className="text-primary hover:underline">Edit Profile</Link> to pick your name color and badge.
              Your badge and name color will appear next to your name on all account posts, comments, and your profile page.
            </p>
            <p className="text-sm text-muted-foreground">
              Your subscription stays active for the selected period. If it expires, your name color and badge will be hidden until you renew.
            </p>
          </div>
        </div>
      </div>
    </Layout>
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
