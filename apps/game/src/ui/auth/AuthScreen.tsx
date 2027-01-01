import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest, type Player } from "@/services/api-client";
import { useAuthStore } from "@/store/auth-store";

type AuthMode = "login" | "register" | "forgot" | "reset";

export function AuthScreen() {
  const [mode, setMode] = useState<AuthMode>(
    new URLSearchParams(window.location.search).has("resetPassword") ? "reset" : "login",
  );
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const queryClient = useQueryClient();
  const setPlayer = useAuthStore((state) => state.setPlayer);
  const setAuthNotice = useAuthStore((state) => state.setNotice);
  const authMutation = useMutation({
    mutationFn: async (form: FormData) => {
      const username = String(form.get("username") ?? "");
      const email = String(form.get("email") ?? "");
      const password = String(form.get("password") ?? "");
      if (mode === "register") {
        if (password !== String(form.get("confirmPassword") ?? "")) {
          throw new Error("Passwords do not match.");
        }
        return apiRequest<{ user: Player; emailVerificationEmailSent: boolean }>("/auth/register", {
          method: "POST",
          body: JSON.stringify({ username, email, password }),
        });
      }
      if (mode === "forgot") {
        const result = await apiRequest<{ message: string }>("/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email }),
        });
        return { forgot: true, message: result.message };
      }
      if (mode === "reset") {
        const password = String(form.get("password") ?? "");
        if (password !== String(form.get("confirmPassword") ?? "")) {
          throw new Error("Passwords do not match.");
        }
        const token = new URLSearchParams(window.location.search).get("resetPassword");
        if (!token) throw new Error("This reset link is invalid or expired.");
        await apiRequest<{ passwordReset: boolean }>("/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({ token, password }),
        });
        return { forgot: true, message: "Password updated. You can now sign in." };
      }
      return apiRequest<{ user: Player }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
    },
    onSuccess: (result) => {
      if ("user" in result) {
        setPlayer(result.user);
        setAuthNotice(
          "emailVerificationEmailSent" in result
            ? result.emailVerificationEmailSent
              ? "Account created. Check your email for a verification link."
              : "Account created. Email delivery is unavailable; you can play now and resend verification later."
            : null,
        );
        queryClient.setQueryData(["auth", "me"], result.user);
        return;
      }
      setMessage(result.message);
      if (mode === "reset") {
        const url = new URL(window.location.href);
        url.searchParams.delete("resetPassword");
        window.history.replaceState({}, "", url);
      }
    },
  });

  const title =
    mode === "register"
      ? "Create your account"
      : mode === "forgot" || mode === "reset"
        ? "Reset password"
        : "Welcome back";

  return (
    <main className="auth-screen">
      <div className="auth-backdrop" />
      <a className="auth-brand" href="/" aria-label="Virtual Bilimora home">
        <span className="wordmark-mark">V</span> VIRTUAL <b>BILIMORA</b>
      </a>
      <section className="auth-card" aria-labelledby="auth-title">
        <span className="eyebrow">GUJARAT, INDIA · YOUR WORLD AWAITS</span>
        <h1 id="auth-title">{title}</h1>
        <p className="auth-subtitle">
          {mode === "register"
            ? "Create a persistent identity and make Bilimora your own."
            : mode === "reset"
              ? "Choose a new password for your Virtual Bilimora account."
              : mode === "forgot"
                ? "We’ll send a secure reset link if an account exists."
                : "Sign in to continue exploring Bilimora."}
        </p>
        {(mode === "forgot" || mode === "reset") && message ? (
          <p className="auth-success" role="status">
            {message}
          </p>
        ) : null}
        <form
          className="auth-form"
          onSubmit={(event) => {
            event.preventDefault();
            setMessage("");
            authMutation.mutate(new FormData(event.currentTarget));
          }}
        >
          {mode === "register" ? (
            <label>
              Username
              <input
                name="username"
                minLength={3}
                maxLength={24}
                pattern="[A-Za-z0-9_]+"
                autoComplete="username"
                required
              />
            </label>
          ) : null}
          {mode !== "reset" ? (
            <label>
              Email
              <input name="email" type="email" maxLength={254} autoComplete="email" required />
            </label>
          ) : null}
          {mode !== "forgot" ? (
            <>
              <label>
                Password
                <span className="password-input">
                  <input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    minLength={mode === "register" ? 12 : 1}
                    maxLength={128}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </span>
              </label>
              {mode === "register" || mode === "reset" ? (
                <label>
                  Confirm password
                  <input
                    name="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                    required
                  />
                </label>
              ) : null}
            </>
          ) : null}
          {authMutation.error ? (
            <p className="auth-error" role="alert">
              {authMutation.error.message}
            </p>
          ) : null}
          {message && mode !== "forgot" && mode !== "reset" ? (
            <p className="auth-success" role="status">
              {message}
            </p>
          ) : null}
          <button
            className="primary-button auth-submit"
            type="submit"
            disabled={authMutation.isPending}
          >
            {authMutation.isPending
              ? "Please wait…"
              : mode === "register"
                ? "Create account"
                : mode === "forgot"
                  ? "Send reset link"
                  : mode === "reset"
                    ? "Update password"
                    : "Sign in"}
          </button>
        </form>
        <div className="auth-links">
          {mode === "login" ? (
            <>
              <button
                onClick={() => {
                  setMode("forgot");
                  setMessage("");
                }}
              >
                Forgot password?
              </button>
              <span>
                New to Bilimora?{" "}
                <button
                  onClick={() => {
                    setMode("register");
                    setMessage("");
                  }}
                >
                  Create account
                </button>
              </span>
            </>
          ) : (
            <button
              onClick={() => {
                setMode("login");
                setMessage("");
              }}
            >
              Back to sign in
            </button>
          )}
        </div>
      </section>
      <p className="auth-footer">A persistent world inspired by the real Bilimora.</p>
    </main>
  );
}
