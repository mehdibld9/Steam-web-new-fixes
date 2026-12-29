import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { useGetMe } from "@workspace/api-client-react";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, ArrowUpRight, Check, Copy, CreditCard, MessageCircle, Wallet } from "lucide-react";
import { FaPaypal } from "react-icons/fa";
import { Link } from "wouter";

const MANUAL_PAYMENT_URL = "https://linktr.ee/mehdibld";
const KOFI_PRO_PRODUCTS = {
  "3-months": { name: "3 months", productCode: "d203f0e0a8", href: "https://ko-fi.com/s/d203f0e0a8" },
  "6-months": { name: "6 months", productCode: "ff42d9583f", href: "https://ko-fi.com/s/ff42d9583f" },
  "1-year": { name: "1 year", productCode: "5e3fa0fe88", href: "https://ko-fi.com/s/5e3fa0fe88" },
} as const;

const manualMethods = [
  { name: "Crypto / USDT", detail: "USDT and other options", href: MANUAL_PAYMENT_URL, deliveryLabel: "Manual delivery", deliveryKind: "manual" },
  { name: "Binance", detail: "Open payment link", href: MANUAL_PAYMENT_URL, deliveryLabel: "Manual delivery", deliveryKind: "manual" },
  { name: "RedotPay", detail: "Open payment link", href: MANUAL_PAYMENT_URL, deliveryLabel: "Manual delivery", deliveryKind: "manual" },
  { name: "Bybit", detail: "Open payment link", href: MANUAL_PAYMENT_URL, deliveryLabel: "Manual delivery", deliveryKind: "manual" },
  { name: "Baridimob", detail: "Open payment link", href: MANUAL_PAYMENT_URL, deliveryLabel: "Manual delivery", deliveryKind: "manual" },
] as const;

function PaymentLogo({ name }: { name: string }) {
  if (name.startsWith("PayPal")) {
    return <FaPaypal className="h-7 w-7 text-[#003087]" aria-hidden="true" />;
  }
  if (name === "Credit card") {
    return (
      <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true">
        <rect x="6" y="10" width="28" height="20" rx="4" fill="#111827" />
        <rect x="6" y="15" width="28" height="4" fill="#fff" />
        <rect x="10" y="23" width="8" height="3" rx="1" fill="#fff" />
      </svg>
    );
  }
  if (name === "Crypto / USDT") {
    return (
      <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
        <path fill="#50AF95" d="M18.7538 10.5176c0 .6251-2.2379 1.1483-5.2381 1.2812l.0028.0007c-.0848.0064-.5233.0325-1.5012.0325-.7778 0-1.33-.0233-1.5237-.0325-3.0059-.1322-5.2495-.6555-5.2495-1.2819s2.2436-1.149 5.2495-1.2834v2.0442c.1965.0142.7594.0474 1.5372.0474.9334 0 1.4008-.0389 1.4849-.0466V9.2356c2.9994.1337 5.2381.657 5.2381 1.282zm5.19.5466L12.1248 22.389a.1803.1803 0 0 1-.2496 0L.0562 11.0635a.1781.1781 0 0 1-.0382-.2079l4.3762-9.1921a.1767.1767 0 0 1 .1626-.1026h14.8878a.1768.1768 0 0 1 .1612.1032l4.3762 9.1922a.1782.1782 0 0 1-.0382.2079zm-4.478-.4038c0-.8068-2.5515-1.4799-5.9473-1.6369V7.195h4.186V4.4055H6.3076V7.195h4.1852v1.8286c-3.4018.1562-5.9601.83-5.9601 1.6376 0 .8075 2.5583 1.4806 5.9601 1.6376v5.8618h3.025v-5.8639c3.394-.1563 5.948-.8295 5.948-1.6363z" />
      </svg>
    );
  }
  if (name === "Binance") {
    return (
      <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
        <path fill="#F0B90B" d="m16.624 13.9202 2.7175 2.7154-7.353 7.353-7.353-7.352 2.7175-2.7164 4.6355 4.6595 4.6356-4.6595zm4.6366-4.6366L24 12l-2.7154 2.7164L18.5682 12l2.6924-2.7164zm-9.272.001 2.7163 2.6914-2.7164 2.7174v-.001L9.2721 12l2.7164-2.7154zm-9.2722-.001L5.4088 12l-2.6914 2.6924L0 12l2.7164-2.7164zM11.9885.0115l7.353 7.329-2.7174 2.7154-4.6356-4.6356-4.6355 4.6595-2.7174-2.7154z" />
      </svg>
    );
  }
  if (name === "Bybit") {
    return (
      <svg viewBox="0 0 87 34" className="h-7 w-14" aria-hidden="true">
        <path d="M62.0083 25.3572V3H66.5022V25.3572H62.0083Z" fill="#F7A600" />
        <path d="M9.63407 31.9983H0V9.64111H9.24666C13.7406 9.64111 16.3591 12.0903 16.3591 15.9214C16.3591 18.4013 14.6774 20.0039 13.5134 20.5375C14.9028 21.1652 16.6813 22.5779 16.6813 25.5624C16.6813 29.7373 13.7406 31.9983 9.63407 31.9983ZM8.89096 13.5355H4.4939V18.6852H8.89096C10.7981 18.6852 11.8651 17.6488 11.8651 16.1095C11.8651 14.5719 10.7981 13.5355 8.89096 13.5355ZM9.18151 22.6104H4.4939V28.1056H9.18151C11.2189 28.1056 12.1874 26.8503 12.1874 25.3418C12.1874 23.835 11.2171 22.6104 9.18151 22.6104Z" fill="#111827" />
        <path d="M30.3882 22.8293V31.9983H25.926V22.8293L19.0073 9.64111H23.8886L28.1888 18.6527L32.4239 9.64111H37.3052L30.3882 22.8293Z" fill="#111827" />
        <path d="M50.0457 31.9983H40.4116V9.64111H49.6583C54.1522 9.64111 56.7707 12.0903 56.7707 15.9214C56.7707 18.4013 55.089 20.0039 53.925 20.5375C55.3144 21.1652 57.093 22.5779 57.093 25.5624C57.093 29.7373 54.1522 31.9983 50.0457 31.9983ZM49.3026 13.5355H44.9055V18.6852H49.3026C51.2097 18.6852 52.2768 17.6488 52.2768 16.1095C52.2768 14.5719 51.2097 13.5355 49.3026 13.5355ZM49.5931 22.6104H44.9055V28.1056H49.5931C51.6305 28.1056 52.599 26.8504 52.599 25.3418C52.599 23.835 51.6305 22.6104 49.5931 22.6104Z" fill="#111827" />
        <path d="M80.986 13.5355V32H76.4921V13.5355H70.4785V9.64111H86.9996V13.5355H80.986Z" fill="#111827" />
      </svg>
    );
  }

  const image = name === "RedotPay" ? "/payment-redotpay.png" : "/payment-baridimob.png";
  return <img src={image} alt="" className="max-h-10 max-w-10 object-contain" />;
}

function PaymentOption({
  name,
  detail,
  href,
  deliveryLabel,
  deliveryKind,
}: {
  name: string;
  detail: string;
  href: string;
  deliveryLabel?: string;
  deliveryKind?: "automatic" | "manual";
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-secondary/40"
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-background">
        <PaymentLogo name={name} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <strong className="min-w-0 text-sm font-bold text-foreground">{name}</strong>
          {deliveryLabel && (
            <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${deliveryKind === "manual" ? "bg-red-500/10 text-red-400" : "bg-emerald-500/10 text-emerald-400"}`}>
              {deliveryLabel}
            </span>
          )}
        </span>
        <span className="mt-0.5 hidden text-xs text-muted-foreground sm:block">{detail}</span>
      </span>
      <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </a>
  );
}

export default function Checkout() {
  const { data: user } = useGetMe();
  const [copyError, setCopyError] = useState("");
  const [copiedReference, setCopiedReference] = useState(false);
  const params = new URLSearchParams(window.location.search);
  const plan = params.get("plan") === "pro" ? "Pro" : "Premium";
  const requestedTerm = params.get("term");
  const proTerm = Object.entries(KOFI_PRO_PRODUCTS).find(([term]) => term === requestedTerm)?.[1]
    ?? KOFI_PRO_PRODUCTS["1-year"];
  const referenceMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/kofi/purchase-reference", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productCode: proTerm.productCode }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || "Could not create a purchase reference.");
      }
      return response.json() as Promise<{ reference: string; expiresAt: string }>;
    },
    onSuccess: () => setCopiedReference(false),
  });
  const automaticMethods = [
    { name: "PayPal", detail: "Continue with PayPal", href: proTerm.href, deliveryLabel: "Auto delivery", deliveryKind: "automatic" },
    { name: "Credit card", detail: "Continue with card", href: proTerm.href, deliveryLabel: "Auto delivery", deliveryKind: "automatic" },
  ] as const;

  const copyReference = async () => {
    const reference = referenceMutation.data?.reference;
    if (!reference) return;
    setCopyError("");
    try {
      await navigator.clipboard.writeText(reference);
      setCopiedReference(true);
    } catch {
      setCopiedReference(false);
      setCopyError("Copy failed. Select and copy the reference manually.");
    }
  };

  return (
    <Layout>
      <main className="container mx-auto w-full max-w-screen-2xl space-y-4 px-4 py-4 lg:min-h-[calc(100vh_-_3.5rem)] lg:flex lg:flex-col lg:justify-center">
        <Link
          href="/premium"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Premium
        </Link>

        <header className="space-y-1 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Wallet className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-black sm:text-2xl">Choose a payment method</h1>
          <p className="text-sm text-muted-foreground">
            Selected plan: <strong className="text-foreground">{plan}{plan === "Pro" ? ` — ${proTerm.name}` : ""}</strong>
            <span className="hidden sm:inline">. Choose a method to continue to the payment page.</span>
          </p>
        </header>

        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          {plan === "Pro" ? (
            <section className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <CreditCard className="h-4 w-4" />
                Automatic Pro payment
              </h2>
              <p className="text-xs text-muted-foreground sm:hidden">
                Use a reference or pay with your SteamFamily account email for automatic delivery.
              </p>
              <ol className="hidden list-decimal space-y-1 pl-5 text-xs text-muted-foreground sm:block">
                <li>Create a one-time reference below.</li>
                <li>Copy it, open your Ko-fi product, and paste it into the order message.</li>
                <li>Complete payment; Pro and points activate automatically.</li>
              </ol>
              <p className="hidden text-xs text-muted-foreground sm:block">
                The reference works if your Ko-fi email differs. Without a reference, use your SteamFamily account email.
              </p>
              <div className="space-y-2">
                {automaticMethods.map((method) => (
                  <PaymentOption key={method.name} {...method} />
                ))}
              </div>
              {!user ? (
                <div className="rounded-lg border border-border bg-background p-4 text-sm">
                  <p className="mb-3 text-muted-foreground">Log in to create a purchase reference tied to your account.</p>
                  <Link href="/login">
                    <Button className="w-full">Log in to continue</Button>
                  </Link>
                </div>
              ) : referenceMutation.data ? (
                <div className="space-y-3 rounded-lg border border-primary/30 bg-background p-3 sm:p-4">
                  <div>
                    <p className="text-sm font-semibold">Paste this into the Ko-fi order message:</p>
                    <div className="mt-2 flex items-center gap-2">
                      <code className="min-w-0 flex-1 select-all break-all rounded bg-muted px-3 py-2 font-mono text-sm">
                        {referenceMutation.data.reference}
                      </code>
                      <Button type="button" variant="outline" size="sm" className="shrink-0 gap-2" aria-label={copiedReference ? "Reference copied" : "Copy purchase reference"} onClick={copyReference}>
                        {copiedReference ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        {copiedReference ? "Copied" : "Copy"}
                      </Button>
                    </div>
                    {copyError && <p role="alert" className="mt-2 text-xs text-destructive">{copyError}</p>}
                    <p className="mt-2 text-xs text-muted-foreground">
                      Valid for 24 hours; one use.
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="mt-1 px-0"
                      onClick={() => referenceMutation.mutate()}
                      disabled={referenceMutation.isPending}
                    >
                      {referenceMutation.isPending ? "Creating new reference..." : "Create a new reference"}
                    </Button>
                    <Button asChild type="button" variant="outline" size="sm" className="mt-2 gap-2">
                      <Link href="/messages">
                        <MessageCircle className="h-4 w-4" />
                        Contact Support
                      </Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  type="button"
                  className="w-full"
                  onClick={() => referenceMutation.mutate()}
                  disabled={referenceMutation.isPending}
                >
                  {referenceMutation.isPending ? "Creating reference..." : "Create purchase reference"}
                </Button>
              )}
              {referenceMutation.isError && (
                <p role="alert" className="text-sm text-destructive">
                  {referenceMutation.error instanceof Error
                    ? referenceMutation.error.message
                    : "Could not create a purchase reference."}
                </p>
              )}
            </section>
          ) : (
            <section className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground sm:p-5">
              Ko-fi automatic checkout is currently available for Pro only. Use a manual method for Premium.
            </section>
          )}

          <section className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Other Payment Methods
            </h2>
            {plan === "Pro" && (
              <>
                <p className="text-xs text-muted-foreground">
                  Without a reference, use your SteamFamily account email for automatic activation. The other methods need manual activation.
                </p>
                <PaymentOption
                  name="PayPal (no reference)"
                  detail="Use your SteamFamily account email"
                  href={proTerm.href}
                  deliveryLabel="Auto by email"
                  deliveryKind="automatic"
                />
              </>
            )}
            {manualMethods.map((method) => (
              <PaymentOption key={method.name} {...method} />
            ))}
          </section>
        </div>

        <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
          <Link href="/premium">
            <Button variant="outline" size="sm">Return to Premium</Button>
          </Link>
        </div>
      </main>
    </Layout>
  );
}
