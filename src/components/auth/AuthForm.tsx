"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FiArrowRight, FiEye, FiEyeOff, FiMail } from "react-icons/fi";
import { createClient } from "@/lib/supabase/client";

export type AuthMode = "login" | "signup" | "forgot" | "update";

const copy = {
  login: [
    "Welcome back",
    "Sign in to pick up where your inspiration left off.",
    "Sign in",
  ],
  signup: [
    "Make yourself at home",
    "Create an account and start your own style collection.",
    "Create account",
  ],
  forgot: [
    "Forgot your password?",
    "We’ll email you a link to choose a new one.",
    "Send reset link",
  ],
  update: [
    "A fresh start",
    "Choose a new password for your GlamFit account.",
    "Update password",
  ],
};

export function AuthForm({
  mode,
  next,
  configured,
  initialError,
}: {
  mode: AuthMode;
  next: string;
  configured: boolean;
  initialError: string;
}) {
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState(initialError);
  const [notice, setNotice] = useState("");
  const [unconfirmedEmail, setUnconfirmedEmail] = useState("");
  const router = useRouter();
  const [title, description, action] = copy[mode];
  const target = encodeURIComponent(next);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    if (
      (mode === "signup" || mode === "update") &&
      password !== form.get("confirmPassword")
    ) {
      setError("The passwords don’t match. Please check both fields.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    setUnconfirmedEmail("");
    try {
      const supabase = createClient();
      const callback = `${window.location.origin}/auth/callback?next=${target}`;
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: String(form.get("name") || "").trim() },
            emailRedirectTo: callback,
          },
        });
        if (error) throw error;
        if (!data.session) {
          setNotice(
            "Check your inbox to confirm your email, then come back to sign in. If you already have an account, use Sign in below.",
          );
          return;
        }
      } else if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) {
          if (error.code === "email_not_confirmed") setUnconfirmedEmail(email);
          throw error;
        }
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/loginsignup?mode=update")}`,
        });
        if (error) throw error;
        setNotice(
          "If an account exists for this email, a password-reset link is on its way. Check your inbox and spam folder.",
        );
        return;
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
      }
      router.replace(next);
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "We couldn’t reach the account service. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setBusy(true);
    setError("");
    try {
      const { error } = await createClient().auth.resend({
        type: "signup",
        email: unconfirmedEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${target}`,
        },
      });
      if (error) throw error;
      setNotice("A new confirmation email is on its way. Check your inbox.");
      setUnconfirmedEmail("");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not send the email. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel auth-panel" aria-labelledby="auth-heading">
      <h2 id="auth-heading">{title}</h2>
      <p className="panel-copy">{description}</p>
      {!configured ? (
        <div className="notice mt-6" role="status">
          <strong>Account setup is almost ready.</strong>
          <p className="mt-2">
            Connect a Supabase project to enable sign-in. Add the project URL
            and publishable key to <code>.env.local</code>, then follow{" "}
            <code>docs/SETUP.md</code>.
          </p>
        </div>
      ) : (
        <>
          <form className="form-stack" onSubmit={submit} aria-busy={busy}>
            {mode === "signup" && (
              <div className="field">
                <label htmlFor="name">Your name</label>
                <input
                  id="name"
                  name="name"
                  className="input"
                  autoComplete="name"
                  placeholder="What should we call you?"
                  required
                  maxLength={60}
                  disabled={busy}
                />
              </div>
            )}
            {mode !== "update" && (
              <div className="field">
                <label htmlFor="email">Email address</label>
                <input
                  id="email"
                  name="email"
                  className="input"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                  maxLength={254}
                  disabled={busy}
                />
              </div>
            )}
            {mode !== "forgot" && (
              <div className="field">
                <label htmlFor="password">
                  {mode === "update" ? "New password" : "Password"}
                </label>
                <div className="password-field">
                  <input
                    id="password"
                    name="password"
                    className="input"
                    type={visible ? "text" : "password"}
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    minLength={mode === "login" ? 1 : 8}
                    maxLength={128}
                    required
                    disabled={busy}
                    aria-describedby={
                      mode !== "login" ? "password-hint" : undefined
                    }
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setVisible(!visible)}
                    aria-label={visible ? "Hide password" : "Show password"}
                  >
                    {visible ? <FiEyeOff /> : <FiEye />}
                  </button>
                </div>
                {mode !== "login" && (
                  <p id="password-hint" className="field-hint">
                    Use at least 8 characters.
                  </p>
                )}
              </div>
            )}
            {(mode === "signup" || mode === "update") && (
              <div className="field">
                <label htmlFor="confirmPassword">Confirm password</label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  className="input"
                  type={visible ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  disabled={busy}
                />
              </div>
            )}
            {mode === "login" && (
              <Link
                className="text-link text-xs justify-self-end"
                href="/loginsignup?mode=forgot"
              >
                Forgot password?
              </Link>
            )}
            {error && (
              <p className="notice notice-error" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="notice notice-success" role="status">
                <FiMail className="inline mr-2" aria-hidden="true" />
                {notice}
              </p>
            )}
            <button
              className="button button-primary full-width"
              disabled={busy}
              type="submit"
            >
              {busy ? (
                <>
                  <span className="spinner" aria-hidden="true" /> Please wait…
                </>
              ) : (
                <>
                  {action}
                  <FiArrowRight aria-hidden="true" />
                </>
              )}
            </button>
          </form>
          {unconfirmedEmail && (
            <button
              className="button button-ghost full-width mt-2"
              type="button"
              onClick={resend}
              disabled={busy}
            >
              Resend confirmation email
            </button>
          )}
        </>
      )}
      <p className="auth-switch">
        {mode === "login" ? (
          <>
            New here?{" "}
            <Link
              className="text-link"
              href={`/loginsignup?mode=signup&next=${target}`}
            >
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link className="text-link" href={`/loginsignup?next=${target}`}>
              Sign in
            </Link>
          </>
        )}
      </p>
    </section>
  );
}
