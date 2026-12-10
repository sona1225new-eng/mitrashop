"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Header, Footer } from "./LandingPageTwo.jsx";
import { useAuth } from "./AuthStore.jsx";

function EyeIcon({ open }) {
  return open ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

function getSafeRedirect() {
  if (typeof window === "undefined") return "/account";
  const params = new URLSearchParams(window.location.search);
  const target = params.get("redirect");
  if (target && target.startsWith("/") && !target.startsWith("//")) {
    return target;
  }
  return "/account";
}

function passwordStrength(pw) {
  if (!pw) return { label: "", level: 0 };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 8 && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { label: "Weak", level: 1 };
  if (score <= 2) return { label: "Fair", level: 2 };
  if (score === 3) return { label: "Good", level: 3 };
  return { label: "Strong", level: 4 };
}

export default function LoginPage({ initialMode = "login" }) {
  const router = useRouter();
  const { isAuthenticated, hydrated, login, signup } = useAuth();

  const [mode, setMode] = useState(initialMode); // "login" | "signup" | "forgot"
  const [banner, setBanner] = useState({ type: "", text: "" });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [googleSignInEnabled, setGoogleSignInEnabled] = useState(false);

  // Login state
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Sign Up state
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showSignupPw, setShowSignupPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);

  // Forgot Password state
  const [forgotIdentifier, setForgotIdentifier] = useState("");

  useEffect(() => {
    if (hydrated && isAuthenticated) {
      router.replace(getSafeRedirect());
    }
  }, [hydrated, isAuthenticated, router]);

  useEffect(() => {
    let active = true;
    fetch("/api/integrations/public", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load sign-in options.");
        return result;
      })
      .then((result) => {
        if (active) setGoogleSignInEnabled(Boolean(result.googleSignIn?.enabled));
      })
      .catch((error) => {
        console.error("Could not load Google Sign-In availability:", error.message);
        if (active) setGoogleSignInEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const googleError = url.searchParams.get("googleError");
    if (!googleError) return;
    const messages = {
      account: "This Google account could not be linked. Sign in with your existing method or contact support.",
      cancelled: "Google sign-in was cancelled. You can try again or use your email.",
      disabled: "Google Sign-In is currently disabled. Please use your email and password.",
      failed: "Google sign-in could not be completed. Please try again.",
      state: "Google sign-in expired or could not be verified. Please try again.",
    };
    setBanner({ type: "error", text: messages[googleError] || messages.failed });
    url.searchParams.delete("googleError");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrors({});
    setBanner({ type: "", text: "" });
  };

  const handleGoogleSignIn = () => {
    const redirect = encodeURIComponent(getSafeRedirect());
    window.location.assign(`/api/customer/auth/google?redirect=${redirect}`);
  };

  const googleSignInButton = googleSignInEnabled ? (
    <div className="auth-google-area">
      <button type="button" className="auth-google-button" onClick={handleGoogleSignIn}>
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11c-.5 2.5-2 4.6-4.2 6v5.1h6.8c4-3.7 6-8.7 6-14.8Z" />
          <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.8-5.1c-1.9 1.3-4.1 2-6.7 2-5.2 0-9.6-3.5-11.2-8.2H5.8v5.2C9.2 39.6 16.1 44 24 44Z" />
          <path fill="#FBBC05" d="M12.8 27.9a12 12 0 0 1 0-7.8v-5.2H5.8a20 20 0 0 0 0 18.2l7-5.2Z" />
          <path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.9 29.5 4 24 4 16.1 4 9.2 8.4 5.8 14.9l7 5.2c1.6-4.7 6-8.2 11.2-8.2Z" />
        </svg>
        <span>Continue with Google</span>
      </button>
      <div className="auth-google-divider"><span>or continue with email</span></div>
    </div>
  ) : null;

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    const idVal = loginIdentifier.trim();
    if (!idVal) {
      nextErrors.loginIdentifier = "Enter your email address or 10-digit mobile number.";
    } else {
      const digits = idVal.replace(/\D/g, "");
      const isEmail = /\S+@\S+\.\S+/.test(idVal);
      const isPhone = digits.length === 10;
      if (!isEmail && !isPhone) {
        nextErrors.loginIdentifier = "Enter a valid email address or 10-digit mobile number.";
      }
    }
    if (!loginPassword) {
      nextErrors.loginPassword = "Enter your password.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    const result = await login({ identifier: idVal, password: loginPassword, remember: rememberMe });
    setSubmitting(false);

    if (!result.ok) {
      setBanner({ type: "error", text: result.error });
      return;
    }

    setBanner({ type: result.warning ? "info" : "success", text: result.warning || `Welcome back, ${result.user.fullName}! Redirecting to your account...` });
    router.replace(getSafeRedirect());
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (fullName.trim().length < 2) {
      nextErrors.fullName = "Enter your full name (at least 2 characters).";
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    const mobileDigits = mobile.replace(/\D/g, "");
    if (mobileDigits.length !== 10) {
      nextErrors.mobile = "Enter a valid 10-digit mobile number.";
    }
    if (signupPassword.length < 6) {
      nextErrors.signupPassword = "Password must be at least 6 characters.";
    }
    if (confirmPassword !== signupPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }
    if (!agreeTerms) {
      nextErrors.agreeTerms = "Please accept the terms to create an account.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    const result = await signup({
      fullName: fullName.trim(),
      email: email.trim(),
      mobile: mobileDigits,
      password: signupPassword,
    });
    setSubmitting(false);

    if (!result.ok) {
      setBanner({ type: "error", text: result.error });
      return;
    }

    setBanner({ type: result.warning ? "info" : "success", text: result.warning || "Account created! Redirecting to your customer dashboard..." });
    router.replace(getSafeRedirect());
  };

  const handleForgotLookup = async (e) => {
    e.preventDefault();
    if (!forgotIdentifier.trim()) {
      setErrors({ forgotIdentifier: "Enter your registered email or mobile number." });
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      if (resetStage === "lookup") {
        const res = await fetch("/api/customer/password/reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ step: "request", identifier: forgotIdentifier.trim() }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Could not send reset email.");
        setResetStage("verify");
        setBanner({ type: "success", text: data.message || "Reset code sent to your email." });
      } else {
        if (!enteredCode.trim() || newResetPassword.length < 6) {
          setErrors({
            enteredCode: !enteredCode.trim() ? "Enter the 6-digit code from your email." : "",
            newResetPassword: newResetPassword.length < 6 ? "Password must be at least 6 characters." : "",
          });
          return;
        }
        const res = await fetch("/api/customer/password/reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            step: "confirm",
            identifier: forgotIdentifier.trim(),
            code: enteredCode.trim(),
            newPassword: newResetPassword,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Could not reset password.");
        setResetStage("lookup");
        setEnteredCode("");
        setNewResetPassword("");
        setMode("login");
        setBanner({ type: "success", text: data.message || "Password reset successful. Please sign in." });
      }
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const strength = passwordStrength(signupPassword);

  return (
    <div className="shop-page-frame">
      <Header />
      <main className="shop-main auth-main">
        <div className="auth-shell">
          <div className="auth-grid">
            {/* Left Brand / Benefits Panel */}
            <aside className="auth-promo-card">
              <div className="auth-promo-badge">MITRA SHOP ACCOUNT</div>
              <h1>Your electronics &amp; maker workspace, all in one place.</h1>
              <p>
                Track shipments, manage delivery addresses, save components to your wishlist, and view invoices from your Mitra Shop customer dashboard.
              </p>

              <ul className="auth-promo-list">
                <li>
                  <span className="auth-promo-icon" aria-hidden="true">📦</span>
                  <div>
                    <strong>Real-time Order History &amp; Invoices</strong>
                    <span>Access order details, delivery milestones, and printable receipts.</span>
                  </div>
                </li>
                <li>
                  <span className="auth-promo-icon" aria-hidden="true">📍</span>
                  <div>
                    <strong>Saved Delivery Addresses</strong>
                    <span>Sync addresses directly with Mitra Shop checkout.</span>
                  </div>
                </li>
                <li>
                  <span className="auth-promo-icon" aria-hidden="true">💜</span>
                  <div>
                    <strong>Synced Cart &amp; Wishlist</strong>
                    <span>Move parts between your wishlist and cart anytime.</span>
                  </div>
                </li>
              </ul>

              <div className="auth-demo-box">
                <div className="auth-demo-box__head">
                  <span>Customer account</span>
                </div>
                <p>
                  Sign in to view your account profile, saved addresses, and order history.
                </p>
              </div>
            </aside>

            {/* Right Interactive Auth Card */}
            <section className="auth-card" aria-label="Customer authentication">
              {mode !== "forgot" ? (
                <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
                  <div className={`auth-tabs__slider ${mode === "signup" ? "is-signup" : ""}`} aria-hidden="true" />
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "login"}
                    className={`auth-tab ${mode === "login" ? "is-active" : ""}`}
                    onClick={() => switchMode("login")}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "signup"}
                    className={`auth-tab ${mode === "signup" ? "is-active" : ""}`}
                    onClick={() => switchMode("signup")}
                  >
                    Create Account
                  </button>
                </div>
              ) : (
                <div className="auth-forgot-header">
                  <button type="button" className="auth-back-link" onClick={() => switchMode("login")}>
                    ← Back to Sign In
                  </button>
                  <h2>Reset Password</h2>
                  <p>Recover access to your Mitra Shop account.</p>
                </div>
              )}

              {banner.text && (
                <div className={`auth-alert auth-alert--${banner.type}`} role="alert">
                  {banner.text}
                </div>
              )}

              {mode === "login" && (
                <form className="auth-form" onSubmit={handleLoginSubmit} noValidate>
                  <div className="auth-form-head">
                    <h2>Welcome back</h2>
                    <p>Sign in with your email or 10-digit mobile number.</p>
                  </div>

                  {googleSignInButton}

                  <div className="auth-field">
                    <label htmlFor="login-identifier">Email or Mobile Number</label>
                    <input
                      id="login-identifier"
                      type="text"
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="e.g. name@example.com or 10-digit mobile"
                      autoComplete="username"
                      className={errors.loginIdentifier ? "has-error" : ""}
                    />
                    {errors.loginIdentifier && <span className="auth-error">{errors.loginIdentifier}</span>}
                  </div>

                  <div className="auth-field">
                    <div className="auth-field__label-row">
                      <label htmlFor="login-password">Password</label>
                      <button type="button" className="auth-text-btn" onClick={() => switchMode("forgot")}>
                        Forgot Password?
                      </button>
                    </div>
                    <div className="auth-pw-wrap">
                      <input
                        id="login-password"
                        type={showLoginPw ? "text" : "password"}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        className={errors.loginPassword ? "has-error" : ""}
                      />
                      <button
                        type="button"
                        className="auth-pw-toggle"
                        onClick={() => setShowLoginPw((v) => !v)}
                        aria-label={showLoginPw ? "Hide password" : "Show password"}
                      >
                        <EyeIcon open={showLoginPw} />
                      </button>
                    </div>
                    {errors.loginPassword && <span className="auth-error">{errors.loginPassword}</span>}
                  </div>

                  <label className="auth-checkbox">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>Keep me signed in on this device</span>
                  </label>

                  <button type="submit" className="shop-button shop-button--primary auth-submit" disabled={submitting}>
                    {submitting ? "Loading..." : "Sign In to Mitra Shop"}
                  </button>

                  <p className="auth-switch-hint">
                    New to Mitra Shop?{" "}
                    <button type="button" className="auth-text-btn" onClick={() => switchMode("signup")}>
                      Create an account
                    </button>
                  </p>
                </form>
              )}

              {mode === "signup" && (
                <form className="auth-form" onSubmit={handleSignupSubmit} noValidate>
                  <div className="auth-form-head">
                    <h2>Create your account</h2>
                    <p>Join Mitra Shop for faster checkout and order tracking.</p>
                  </div>

                  {googleSignInButton}

                  <div className="auth-field">
                    <label htmlFor="signup-name">Full Name</label>
                    <input
                      id="signup-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Priya Nair"
                      autoComplete="name"
                      className={errors.fullName ? "has-error" : ""}
                    />
                    {errors.fullName && <span className="auth-error">{errors.fullName}</span>}
                  </div>

                  <div className="auth-field-row">
                    <div className="auth-field">
                      <label htmlFor="signup-email">Email Address</label>
                      <input
                        id="signup-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        className={errors.email ? "has-error" : ""}
                      />
                      {errors.email && <span className="auth-error">{errors.email}</span>}
                    </div>

                    <div className="auth-field">
                      <label htmlFor="signup-mobile">Mobile Number</label>
                      <input
                        id="signup-mobile"
                        type="tel"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        placeholder="10-digit mobile"
                        autoComplete="tel"
                        className={errors.mobile ? "has-error" : ""}
                      />
                      {errors.mobile && <span className="auth-error">{errors.mobile}</span>}
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="signup-password">Password</label>
                    <div className="auth-pw-wrap">
                      <input
                        id="signup-password"
                        type={showSignupPw ? "text" : "password"}
                        value={signupPassword}
                        onChange={(e) => setSignupPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        autoComplete="new-password"
                        className={errors.signupPassword ? "has-error" : ""}
                      />
                      <button
                        type="button"
                        className="auth-pw-toggle"
                        onClick={() => setShowSignupPw((v) => !v)}
                        aria-label={showSignupPw ? "Hide password" : "Show password"}
                      >
                        <EyeIcon open={showSignupPw} />
                      </button>
                    </div>
                    {signupPassword && (
                      <div className="auth-strength" aria-live="polite">
                        <div className="auth-strength__bars">
                          {[1, 2, 3, 4].map((lvl) => (
                            <span key={lvl} className={strength.level >= lvl ? `is-level-${strength.level}` : ""} />
                          ))}
                        </div>
                        <small>{strength.label}</small>
                      </div>
                    )}
                    {errors.signupPassword && <span className="auth-error">{errors.signupPassword}</span>}
                  </div>

                  <div className="auth-field">
                    <label htmlFor="signup-confirm">Confirm Password</label>
                    <div className="auth-pw-wrap">
                      <input
                        id="signup-confirm"
                        type={showConfirmPw ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter your password"
                        autoComplete="new-password"
                        className={errors.confirmPassword ? "has-error" : ""}
                      />
                      <button
                        type="button"
                        className="auth-pw-toggle"
                        onClick={() => setShowConfirmPw((v) => !v)}
                        aria-label={showConfirmPw ? "Hide confirm password" : "Show confirm password"}
                      >
                        <EyeIcon open={showConfirmPw} />
                      </button>
                    </div>
                    {errors.confirmPassword && <span className="auth-error">{errors.confirmPassword}</span>}
                  </div>

                  <label className="auth-checkbox">
                    <input
                      type="checkbox"
                      checked={agreeTerms}
                      onChange={(e) => setAgreeTerms(e.target.checked)}
                    />
                    <span>I agree to the terms and conditions.</span>
                  </label>
                  {errors.agreeTerms && <span className="auth-error">{errors.agreeTerms}</span>}

                  <button type="submit" className="shop-button shop-button--primary auth-submit" disabled={submitting}>
                    {submitting ? "Loading..." : "Create Account"}
                  </button>

                  <p className="auth-switch-hint">
                    Already have an account?{" "}
                    <button type="button" className="auth-text-btn" onClick={() => switchMode("login")}>
                      Sign In
                    </button>
                  </p>
                </form>
              )}

              {mode === "forgot" && (
                <form className="auth-form" onSubmit={handleForgotLookup} noValidate>
                  <div className="auth-field">
                    <label htmlFor="forgot-identifier">Registered Email or Mobile</label>
                    <input
                      id="forgot-identifier"
                      type="text"
                      value={forgotIdentifier}
                      onChange={(e) => setForgotIdentifier(e.target.value)}
                      placeholder="Enter your email or 10-digit mobile"
                      className={errors.forgotIdentifier ? "has-error" : ""}
                    />
                    {errors.forgotIdentifier && <span className="auth-error">{errors.forgotIdentifier}</span>}
                  </div>
                  {resetStage === "verify" && (
                    <>
                      <div className="auth-field">
                        <label htmlFor="forgot-code">Verification Code</label>
                        <input
                          id="forgot-code"
                          type="text"
                          value={enteredCode}
                          onChange={(e) => setEnteredCode(e.target.value)}
                          placeholder="Enter 6-digit code"
                          className={errors.enteredCode ? "has-error" : ""}
                        />
                        {errors.enteredCode && <span className="auth-error">{errors.enteredCode}</span>}
                      </div>
                      <div className="auth-field">
                        <label htmlFor="forgot-new-pw">New Password</label>
                        <input
                          id="forgot-new-pw"
                          type="password"
                          value={newResetPassword}
                          onChange={(e) => setNewResetPassword(e.target.value)}
                          placeholder="At least 6 characters"
                          className={errors.newResetPassword ? "has-error" : ""}
                        />
                        {errors.newResetPassword && <span className="auth-error">{errors.newResetPassword}</span>}
                      </div>
                    </>
                  )}
                  <button type="submit" className="shop-button shop-button--primary auth-submit" disabled={submitting}>
                    {submitting ? "Please wait..." : resetStage === "lookup" ? "Send reset code" : "Reset password"}
                  </button>
                </form>
              )}
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
