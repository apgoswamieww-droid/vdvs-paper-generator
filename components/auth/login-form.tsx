"use client";

import { useState } from "react";
import { getCsrfToken, getSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  AlertCircle,
  Eye,
  EyeOff,
  Mail,
  Lock,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    try {
      const csrfToken = await getCsrfToken();
      if (!csrfToken) {
        setError("Could not start a sign-in session. Please refresh and try again.");
        setLoading(false);
        return;
      }

      const res = await fetch("/api/auth/callback/credentials?login=1", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "X-Auth-Return-Redirect": "1",
        },
        body: new URLSearchParams({
          csrfToken,
          email,
          password,
          callbackUrl: "/dashboard",
        }),
        redirect: "manual",
      });

      let payload: { url?: unknown } | null = null;
      try {
        payload = await res.json();
      } catch {
        payload = null;
      }

      const rawUrl = typeof payload?.url === "string" ? payload.url : "";
      const errorCode =
        rawUrl && /^https?:\/\//.test(rawUrl)
          ? new URL(rawUrl).searchParams.get("error")
          : null;

      if (errorCode) {
        setLoading(false);
        setError(
          errorCode === "CredentialsSignin"
            ? "Invalid email or password. Please try again."
            : "Sign-in was rejected. Please try again or contact your admin."
        );
        return;
      }

      await getSession();
      router.push(callbackUrl);
      router.refresh();
    } catch {
      setLoading(false);
      setError("Sign-in service is unavailable right now. Please try again in a moment.");
    }
  }

  return (
    <div className="d-flex flex-column gap-3">
      <div>
        <h2 className="h4 fw-bold mb-1 text-body">Welcome back</h2>
        <p className="small text-body-secondary mb-0">
          Sign in to access your VDVS school workspace
        </p>
      </div>

      <Card className="border-0 shadow">
        <CardContent className="p-4">
          {error && (
            <div className="alert alert-danger d-flex align-items-center gap-2 py-2 px-3 small mb-4">
              <AlertCircle size={16} className="flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
            <div>
              <Label htmlFor="email">Email address</Label>
              <div className="input-group">
                <span className="input-group-text bg-body border-end-0 text-body-secondary">
                  <Mail size={16} />
                </span>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@school.edu"
                  required
                  disabled={loading}
                  className="border-start-0 ps-1"
                />
              </div>
            </div>

            <div>
              <div className="d-flex align-items-center justify-content-between mb-1">
                <Label htmlFor="password" className="mb-0">
                  Password
                </Label>
                <a href="#" className="small fw-semibold text-primary">
                  Forgot password?
                </a>
              </div>
              <div className="input-group">
                <span className="input-group-text bg-body border-end-0 text-body-secondary">
                  <Lock size={16} />
                </span>
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  required
                  disabled={loading}
                  className="border-start-0 border-end-0 ps-1"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="btn btn-outline-secondary border-start-0 bg-body text-body-secondary"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              className="w-100 py-2 mt-2 fw-bold"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight size={16} />
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="d-flex align-items-center justify-content-center gap-2 small text-body-secondary">
        <ShieldCheck size={15} className="text-primary" />
        <span>Protected by role-based school authentication</span>
      </div>
    </div>
  );
}
