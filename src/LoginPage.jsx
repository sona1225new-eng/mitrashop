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
  const { isAuthenticated, hydrated, login, signup, findAccountForReset, resetPassword } = useAuth();

  const [mode, setMode] = useState(initialMode); // "login" | "signup" | "forgot"
  const [banner, setBanner] = useState({ type: "", text: "" });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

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
  const [resetStage, setResetStage] = useState("lookup"); // "lookup" | "verify"
  const [demoResetCode, setDemoResetCode] = useState("");
  const [enteredCode, setEnteredCode] = useState("");
  const [newResetPassword, setNewResetPassword] = useState("");
  const [showResetPw, setShowResetPw] = useState(false);

  useEffect(() => {
    if (hydrated && isAuthenticated) {
      router.replace(getSafeRedirect());
    }
  }, [hydrated, isAuthenticated, router]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrors({});
    setBanner({ type: "", text: "" });
    if (nextMode === "forgot") {
      setResetStage("lookup");
      setEnteredCode("");
      setNewResetPassword("");
    }
  };

  const fillDemoCustomer = () => {
    setMode("login");
    setLoginIdentifier("aarav.sharma@mitrashop.demo");
    setLoginPassword("Mitra@123");
    setErrors({});
    setBanner({
      type: "info",
      text: "Demo customer credentials filled. Click Sign In to explore the dashboard.",
    });
  };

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
      nextErrors.agreeTerms = "Please accept the terms to create a demo account.";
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

  const handleForgotLookup = (e) => {
    e.preventDefault();
    if (!forgotIdentifier.trim()) {
      setErrors({ forgotIdentifier: "Enter your registered email or mobile number." });
      return;
    }
    setErrors({});
    const res = findAccountForReset(forgotIdentifier);
    if (!res.ok) {
      setBanner({ type: "error", text: res.error });
      return;
    }
    setDemoResetCode(res.demoCode);
    setResetStage("verify");
    setBanner({
      type: "info",
      text: `Demo Reset Mode: Use verification code ${res.demoCode} to set a new password for ${res.maskedEmail}.`,
    });
  };

  const handleForgotReset = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (enteredCode.trim().toUpperCase() !== demoResetCode) {
      nextErrors.enteredCode = "Verification code does not match the demo code.";
    }
    if (newResetPassword.length < 6) {
      nextErrors.newResetPassword = "New password must be at least 6 characters.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const res = resetPassword({ identifier: forgotIdentifier, newPassword: newResetPassword });
    if (!res.ok) {
      setBanner({ type: "error", text: res.error });
      return;
    }

    setMode("login");
    setLoginIdentifier(forgotIdentifier);
    setLoginPassword("");
    setResetStage("lookup");
    setBanner({ type: "success", text: "Password updated! You can now sign in with your new password." });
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
                  <span>Demo Account Mode</span>
                  <button type="button" className="auth-demo-fill-btn" onClick={fillDemoCustomer}>
                    Fill Demo Credentials
                  </button>
                </div>
                <p>
                  No backend auth server is connected. Accounts &amp; sessions are stored locally in your browser for demonstration.
                </p>
                <div className="auth-demo-creds">
                  <code>aarav.sharma@mitrashop.demo</code>
                  <code>Mitra@123</code>
                </div>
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
                  <p>Recover access to your Mitra Shop demo account.</p>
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

                  <div className="auth-field">
                    <label htmlFor="login-identifier">Email or Mobile Number</label>
                    <input
                      id="login-identifier"
                      type="text"
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="e.g. aarav.sharma@mitrashop.demo or 9876543210"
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
                    {submitting ? "Signing In..." : "Sign In to Mitra Shop"}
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
                    <span>I understand this is a local Demo Account stored in my browser.</span>
                  </label>
                  {errors.agreeTerms && <span className="auth-error">{errors.agreeTerms}</span>}

                  <button type="submit" className="shop-button shop-button--primary auth-submit" disabled={submitting}>
                    {submitting ? "Creating Account..." : "Create Account"}
                  </button>

                  <p className="auth-switch-hint">
                    Already have an account?{" "}
                    <button type="button" className="auth-text-btn" onClick={() => switchMode("login")}>
                      Sign In
                    </button>
                  </p>
                </form>
              )}

              {mode === "forgot" && resetStage === "lookup" && (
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
                  <button type="submit" className="shop-button shop-button--primary auth-submit">
                    Send Demo Verification Code
                  </button>
                </form>
              )}

              {mode === "forgot" && resetStage === "verify" && (
                <form className="auth-form" onSubmit={handleForgotReset} noValidate>
                  <div className="auth-field">
                    <label htmlFor="reset-code">Demo Verification Code</label>
                    <input
                      id="reset-code"
                      type="text"
                      value={enteredCode}
                      onChange={(e) => setEnteredCode(e.target.value)}
                      placeholder="Enter MITRA-2026"
                      className={errors.enteredCode ? "has-error" : ""}
                    />
                    {errors.enteredCode && <span className="auth-error">{errors.enteredCode}</span>}
                  </div>

                  <div className="auth-field">
                    <label htmlFor="reset-password">New Password</label>
                    <div className="auth-pw-wrap">
                      <input
                        id="reset-password"
                        type={showResetPw ? "text" : "password"}
                        value={newResetPassword}
                        onChange={(e) => setNewResetPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className={errors.newResetPassword ? "has-error" : ""}
                      />
                      <button
                        type="button"
                        className="auth-pw-toggle"
                        onClick={() => setShowResetPw((v) => !v)}
                        aria-label={showResetPw ? "Hide password" : "Show password"}
                      >
                        <EyeIcon open={showResetPw} />
                      </button>
                    </div>
                    {errors.newResetPassword && <span className="auth-error">{errors.newResetPassword}</span>}
                  </div>

                  <button type="submit" className="shop-button shop-button--primary auth-submit">
                    Update Password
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
