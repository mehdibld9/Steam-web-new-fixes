import { useLocation, Link } from "wouter";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { CheckCircle2, Eye, EyeOff, Zap, X, ShieldCheck, Mail } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getGetMeQueryKey } from "@workspace/api-client-react";
import { TurnstileWidget } from "@/components/turnstile-widget";

function looksLikeUrl(value: string): boolean {
  return /(?:[a-z][a-z\d+.-]*:\/\/|www\.)|(?:^|\s)(?:(?:[\w-]+\.)+[a-z]{2,}|(?:\d{1,3}\.){3}\d{1,3}|localhost)(?::\d+)?(?:[/?#]|\s|[^\w-]|$)|[/?#]/i.test(value);
}

const formSchema = z.object({
  username: z.string()
    .min(3, "Username must be at least 3 characters")
    .max(30)
    .refine((value) => !looksLikeUrl(value), "Username cannot be a website URL"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  agreeTerms: z.boolean().refine((v) => v === true, {
    message: "You must agree to the terms to continue",
  }),
});

export default function Register() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [registrationLoading, setRegistrationLoading] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [requiresVerification, setRequiresVerification] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [verificationError, setVerificationError] = useState("");
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [codeCooldown, setCodeCooldown] = useState(0);
  const [success, setSuccess] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const verificationInputRef = useRef<HTMLInputElement>(null);

  const { data: registrationSettings, isLoading: registrationSettingsLoading, isFetching: registrationSettingsFetching, isError: registrationSettingsError } = useQuery({
    queryKey: ["registration-settings"],
    queryFn: async () => {
      const response = await fetch("/api/auth/registration-settings", {
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Failed to load registration settings.");
      }
      return response.json() as Promise<{ emailVerificationEnabled: boolean }>;
    },
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
  const emailVerificationEnabled =
    !registrationSettingsFetching &&
    !registrationSettingsError &&
    registrationSettings?.emailVerificationEnabled === true;

  useEffect(() => {
    if (codeCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCodeCooldown((remaining) => Math.max(0, remaining - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [codeCooldown]);

  function startCodeCooldown() {
    setCodeCooldown(60);
  }

  async function registerAccount(values: z.infer<typeof formSchema>) {
    if (!turnstileToken) throw new Error("Complete the bot verification and try again.");
    const token = turnstileToken;
    setTurnstileToken("");
    setTurnstileResetKey((current) => current + 1);
    setRegistrationLoading(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: values.username,
          email: values.email,
          password: values.password,
          turnstileToken: token,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Failed to create account.");
      return result;
    } finally {
      setRegistrationLoading(false);
    }
  }

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { username: "", email: "", password: "", agreeTerms: false },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setSubmitError("");
    if (requiresVerification) {
      await onVerifyRegistration();
      return;
    }
    try {
      const result = await registerAccount(values);
      if ("requiresRegistrationTwoFactor" in result) {
        queryClient.setQueryData(["registration-settings"], {
          emailVerificationEnabled: true,
        });
        setRequiresVerification(true);
        startCodeCooldown();
        setTimeout(() => verificationInputRef.current?.focus(), 100);
      } else {
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        setSuccess(true);
        setTimeout(() => setLocation("/"), 600);
      }
    } catch (e: any) {
      setSubmitError(e.message || "Failed to create account. Username or email may already be taken.");
    }
  }

  async function onResendCode() {
    setVerificationError("");
    setVerificationLoading(true);
    try {
      const res = await fetch("/api/auth/resend-registration-code", {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send the code.");
      startCodeCooldown();
    } catch (e: any) {
      setVerificationError(e.message || "Could not send the verification code.");
    } finally {
      setVerificationLoading(false);
    }
  }

  async function onGetCode() {
    setSubmitError("");
    setVerificationError("");
    const valid = await form.trigger(["username", "email", "password"]);
    if (!valid) return;
    if (requiresVerification) {
      await onResendCode();
      return;
    }
    try {
      const result = await registerAccount(form.getValues());
      if (!("requiresRegistrationTwoFactor" in result)) {
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        setSuccess(true);
        setTimeout(() => setLocation("/"), 600);
        return;
      }
      queryClient.setQueryData(["registration-settings"], {
        emailVerificationEnabled: true,
      });
      setRequiresVerification(true);
      startCodeCooldown();
      setTimeout(() => verificationInputRef.current?.focus(), 100);
    } catch (e: any) {
      setSubmitError(e.message || "Could not send the verification code.");
    }
  }

  async function onVerifyRegistration() {
    setVerificationError("");
    setVerificationLoading(true);
    try {
      const res = await fetch("/api/auth/verify-registration", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: verificationCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid verification code.");
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      setSuccess(true);
      setTimeout(() => setLocation("/"), 600);
    } catch (e: any) {
      setVerificationError(e.message || "Incorrect verification code. Please try again.");
    } finally {
      setVerificationLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left panel — game collage */}
      <div className="hidden lg:block lg:w-1/2 relative overflow-hidden">
        <img
          src="/games-collage-new.png"
          alt=""
          className="absolute inset-0 w-full h-full"
          style={{ objectFit: "cover", objectPosition: "center" }}
        />
        <div className="absolute inset-0 bg-black/10" />
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 bg-background relative">
        <button
          onClick={() => setLocation("/")}
          className="absolute top-4 right-4 p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-3 mb-10 justify-center">
            <span className="font-black text-xl text-foreground">Steam Family</span>
          </div>

          {success ? (
            <div className="flex flex-col items-center gap-4 py-10 text-center">
              <CheckCircle2 className="h-12 w-12 text-green-400" />
              <p className="font-bold text-lg text-foreground">Account verified! Redirecting…</p>
            </div>
          ) : (
            <>
              <div className="mb-8">
                <h2 className="text-3xl font-black text-foreground">Create account</h2>
              </div>

              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  {submitError && (
                    <div className="flex items-start gap-3 bg-red-500/8 border border-red-500/20 rounded-xl px-4 py-3 text-sm text-red-400">
                      <Zap className="h-4 w-4 mt-0.5 shrink-0" />
                      {submitError}
                    </div>
                  )}

                  <FormField
                    control={form.control}
                    name="username"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-semibold text-foreground">Username</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Pick a username"
                            className="h-12 bg-secondary/40 border-border focus:border-primary/60 rounded-xl"
                            {...field}
                            data-testid="input-username"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-semibold text-foreground">Email</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="you@example.com"
                            className="h-12 bg-secondary/40 border-border focus:border-primary/60 rounded-xl"
                            {...field}
                            data-testid="input-email"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {emailVerificationEnabled && (
                    <div className="space-y-1.5">
                      <label className="text-sm font-semibold text-foreground">Verify Code</label>
                      <div className="flex gap-2">
                        <Input
                          ref={verificationInputRef}
                          value={verificationCode}
                          onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                          placeholder="123456"
                          maxLength={6}
                          className="h-12 flex-1 bg-secondary/40 border-border focus:border-primary/60 rounded-xl font-mono tracking-widest"
                        />
                        <Button type="button" variant="outline" className="h-12 rounded-xl px-4" onClick={onGetCode} disabled={registrationLoading || verificationLoading || codeCooldown > 0 || (!requiresVerification && !turnstileToken)}>
                          {registrationLoading || verificationLoading
                            ? "Sending…"
                            : codeCooldown > 0
                              ? `Wait ${codeCooldown}s`
                              : requiresVerification
                                ? "Resend Code"
                                : "Get Code"}
                        </Button>
                      </div>
                      {requiresVerification && (
                        <p className="text-xs text-muted-foreground">
                          Enter the code sent to your email. It expires in 10 minutes.
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        No code? Check your spam folder.
                      </p>
                      {verificationError && <p className="text-xs text-red-400">{verificationError}</p>}
                    </div>
                  )}
                  {registrationSettingsError && (
                    <p role="alert" className="text-xs text-red-400">
                      Could not load registration settings. Please refresh and try again.
                    </p>
                  )}

                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-semibold text-foreground">Password</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input
                              type={showPassword ? "text" : "password"}
                              placeholder="••••••••"
                              className="h-12 bg-secondary/40 border-border focus:border-primary/60 rounded-xl pr-12"
                              {...field}
                              data-testid="input-password"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((v) => !v)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                            >
                              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="agreeTerms"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex items-start gap-3 p-4 rounded-xl bg-secondary/20 border border-border">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                              data-testid="checkbox-terms"
                              className="mt-0.5"
                            />
                          </FormControl>
                          <div>
                            <p className="text-xs text-muted-foreground leading-relaxed">
                              I agree to the{" "}
                              <Link href="/terms" className="text-primary cursor-pointer hover:underline">Terms of Service</Link>
                              {" "}and{" "}
                              <span className="text-primary cursor-pointer hover:underline">Privacy Policy</span>.
                              I understand that sharing accounts may violate Steam's ToS and accept full responsibility.
                            </p>
                            <FormMessage className="mt-1" />
                          </div>
                        </div>
                      </FormItem>
                    )}
                  />

                  {!requiresVerification && (
                    <TurnstileWidget
                      key={turnstileResetKey}
                      action="register"
                      onToken={setTurnstileToken}
                    />
                  )}

                  <Button
                    type="submit"
                    className="w-full h-12 font-bold rounded-xl text-base"
                    disabled={registrationLoading || registrationSettingsLoading || registrationSettingsFetching || registrationSettingsError || (!requiresVerification && !turnstileToken)}
                    data-testid="button-register-submit"
                  >
                    {registrationLoading
                      ? "Creating account…"
                      : requiresVerification && emailVerificationEnabled
                        ? "Verify & Create Account"
                        : "Create Account"}
                  </Button>
                </form>
              </Form>
            </>
          )}

          <p className="mt-8 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="text-primary font-semibold hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
