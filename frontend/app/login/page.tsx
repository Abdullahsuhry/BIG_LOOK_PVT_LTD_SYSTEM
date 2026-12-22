"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { 
  Mail, 
  Lock, 
  ArrowRight, 
  CheckCircle2, 
  AlertCircle,
  RotateCcw,
  ChevronLeft,
  KeyRound,
  ShieldCheck,
  Sparkles
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { apiRequest, setAuthToken, setCurrentUser, setRefreshToken } from "@/lib/api";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Primary view: 'login' or 'forgot_password'
  const [view, setView] = useState<"login" | "forgot_password">("login");

  // Login steps: 'credentials' -> 'otp_verify'
  const [loginStep, setLoginStep] = useState<"credentials" | "otp_verify">("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginOtp, setLoginOtp] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);

  // Forgot password steps: 'request' -> 'verify_reset'
  const [resetStep, setResetStep] = useState<"request" | "verify_reset">("request");
  const [resetOtp, setResetOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Feedback states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Auto-detect query params from registration or expired session redirection
  useEffect(() => {
    const registered = searchParams.get("registered");
    const registeredEmail = searchParams.get("email");
    const expired = searchParams.get("expired");
    if (registeredEmail) {
      setEmail(registeredEmail);
    }
    if (registered && registeredEmail) {
      setSuccess(`Account registered successfully for ${registeredEmail}! Please enter your password to receive your 6-digit OTP.`);
    } else if (expired) {
      setError("Your session expired or was invalid. Please sign in again to continue.");
    }
  }, [searchParams]);

  // Handle post-authentication redirection based on role
  const handlePostAuthSuccess = (res: any) => {
    setAuthToken(res.access_token);
    if (res.refresh_token) {
      setRefreshToken(res.refresh_token);
    }
    setCurrentUser(res.user);

    const isSuperAdmin = res.user.is_superuser || res.user.roles?.some((r: any) => r.name === "Super Admin");
    const isStaff = isSuperAdmin || res.user.roles?.some((r: any) => 
      [
        "Admin", 
        "Production Manager", 
        "Product Manager", 
        "Inventory Manager", 
        "Sales Manager", 
        "Warehouse Manager", 
        "Finance Manager", 
        "Delivery Manager"
      ].includes(r.name)
    );
    const isDealer = res.user.roles?.some((r: any) => r.name === "Dealer");

    const nextUrl = searchParams.get("next");
    if (nextUrl && nextUrl.startsWith("/")) {
      router.push(nextUrl);
      return;
    }

    if (isStaff) {
      router.push("/admin");
    } else if (isDealer) {
      router.push("/dealers");
    } else {
      router.push("/products");
    }
  };

  // ==============================================================
  // STEP 1: VERIFY PASSWORD -> DISPATCH 6-DIGIT EMAIL OTP
  // ==============================================================
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password })
      });

      if (res.otp_required) {
        setLoginStep("otp_verify");
        setSuccess(res.message || `Verification code dispatched to ${email}. Please check your email inbox.`);
        if (res.dev_otp) {
          setDevOtp(res.dev_otp);
          setLoginOtp(res.dev_otp);
        }
      } else if (res.access_token) {
        handlePostAuthSuccess(res);
      }
    } catch (err: any) {
      setError(err.message || "Invalid credentials. Please verify your email and password.");
    } finally {
      setLoading(false);
    }
  };

  // ==============================================================
  // STEP 2: VERIFY 6-DIGIT OTP AND COMPLETE LOGIN
  // ==============================================================
  const handleLoginOtpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await apiRequest("/auth/login/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), otp: loginOtp.trim() })
      });

      handlePostAuthSuccess(res);
    } catch (err: any) {
      setError(err.message || "Invalid or expired OTP. Please re-check the 6-digit code.");
    } finally {
      setLoading(false);
    }
  };

  // Resend Login OTP
  const handleResendLoginOtp = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password })
      });
      setSuccess(`A fresh 6-digit verification code has been dispatched to ${email}.`);
      if (res.dev_otp) {
        setDevOtp(res.dev_otp);
        setLoginOtp(res.dev_otp);
      }
    } catch (err: any) {
      setError(err.message || "Could not resend OTP. Please wait before trying again.");
    } finally {
      setLoading(false);
    }
  };

  // ==============================================================
  // FORGOT PASSWORD FLOW: REQUEST RESET OTP
  // ==============================================================
  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await apiRequest("/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), purpose: "reset_password" })
      });

      setSuccess(res.message || `Password reset code sent to ${email}. Check your email.`);
      if (res.dev_otp) {
        setDevOtp(res.dev_otp);
        setResetOtp(res.dev_otp);
      }
      setResetStep("verify_reset");
    } catch (err: any) {
      setError(err.message || "Could not process password reset for this email.");
    } finally {
      setLoading(false);
    }
  };

  // FORGOT PASSWORD FLOW: VERIFY OTP AND SET NEW PASSWORD
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      setLoading(false);
      return;
    }

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long.");
      setLoading(false);
      return;
    }

    try {
      const res = await apiRequest("/auth/setup-password", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          otp: resetOtp.trim(),
          password: newPassword,
          password_confirmation: confirmPassword
        })
      });

      setSuccess("Password updated successfully! Logging you in...");
      handlePostAuthSuccess(res);
    } catch (err: any) {
      setError(err.message || "Could not reset password. Please check your verification code.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-premium p-8 space-y-6">
        
        {/* Header Brand */}
        <div className="text-center flex flex-col items-center">
          <BrandLogo size="lg" orientation="vertical" lightText={false} />
          <h1 className="text-xl font-black text-navy-950 mt-3">
            {view === "login" 
              ? (loginStep === "credentials" ? "Account Sign In" : "Two-Factor Verification")
              : (resetStep === "request" ? "Forgot Password" : "Reset Password")}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {view === "login"
              ? (loginStep === "credentials" 
                  ? "Enter your credentials to receive your 6-digit email OTP" 
                  : `Verification code dispatched to ${email}`)
              : (resetStep === "request"
                  ? "Enter your registered email to receive a password reset code"
                  : `Enter the code sent to ${email} and choose a new password`)}
          </p>
        </div>

        {/* Notification Alerts */}
        {error && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 flex items-start space-x-2.5 text-xs text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}
        {success && (
          <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start space-x-2.5 text-xs text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <span className="leading-relaxed">{success}</span>
          </div>
        )}

        {/* ============================================================== */}
        {/* VIEW 1 - STEP 1: EMAIL & PASSWORD LOGIN */}
        {/* ============================================================== */}
        {view === "login" && loginStep === "credentials" && (
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none focus:ring-1 focus:ring-navy-900"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setView("forgot_password");
                    setResetStep("request");
                    setError(null);
                    setSuccess(null);
                  }}
                  className="text-xs font-semibold text-gold-600 hover:text-gold-700 hover:underline"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none focus:ring-1 focus:ring-navy-900"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold text-sm tracking-wide transition-all shadow-md flex items-center justify-center space-x-2"
            >
              {loading ? (
                <span>Validating Credentials...</span>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg text-center">
              <p className="text-[11px] text-slate-500 flex items-center justify-center space-x-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-gold-500" />
                <span>Protected by Argon2id & Automatic 6-Digit Email OTP</span>
              </p>
            </div>
          </form>
        )}

        {/* ============================================================== */}
        {/* VIEW 1 - STEP 2: FILL 6-DIGIT OTP AND COMPLETE LOGIN */}
        {/* ============================================================== */}
        {view === "login" && loginStep === "otp_verify" && (
          <form onSubmit={handleLoginOtpVerify} className="space-y-4">
            <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-950 leading-relaxed space-y-1.5">
              <div className="flex items-center space-x-2 font-bold text-blue-900">
                <KeyRound className="w-4 h-4 text-blue-600" />
                <span>Verification Code Sent</span>
              </div>
              <p>
                An official 6-digit OTP has been sent to <strong>{email}</strong>. Enter it below to access your account.
              </p>
            </div>

            {/* Quick-fill helper for development / demonstration */}
            {devOtp && (
              <div className="p-2.5 bg-gold-50 border border-gold-300 rounded-lg flex items-center justify-between text-xs text-navy-950">
                <div className="flex items-center space-x-1.5">
                  <Sparkles className="w-4 h-4 text-gold-600" />
                  <span>Dev OTP Code: <strong className="font-mono text-sm tracking-wider">{devOtp}</strong></span>
                </div>
                <button
                  type="button"
                  onClick={() => setLoginOtp(devOtp)}
                  className="px-2 py-1 text-[11px] font-bold bg-gold-400 hover:bg-gold-500 text-navy-950 rounded shadow-xs"
                >
                  Fill Code
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 text-center">
                Enter 6-Digit Verification Code
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={loginOtp}
                onChange={(e) => setLoginOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="••••••"
                autoFocus
                className="w-full text-center tracking-[0.5em] font-mono text-2xl py-3 rounded-lg border-2 border-slate-300 focus:border-navy-900 focus:outline-none focus:ring-1 focus:ring-navy-900 font-bold bg-slate-50"
              />
            </div>

            <button
              type="submit"
              disabled={loading || loginOtp.length !== 6}
              className="w-full py-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm tracking-wide transition-all shadow-md flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              {loading ? (
                <span>Verifying Code...</span>
              ) : (
                <>
                  <span>Verify & Access Account</span>
                  <CheckCircle2 className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setLoginStep("credentials");
                  setError(null);
                  setSuccess(null);
                }}
                className="flex items-center space-x-1 text-slate-600 hover:text-navy-950 font-semibold"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Change Email / Password</span>
              </button>

              <button
                type="button"
                onClick={handleResendLoginOtp}
                disabled={loading}
                className="flex items-center space-x-1 text-gold-600 hover:text-gold-700 font-bold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Resend Code</span>
              </button>
            </div>
          </form>
        )}

        {/* ============================================================== */}
        {/* VIEW 2: FORGOT PASSWORD (RESET PASSWORD VIA OTP) */}
        {/* ============================================================== */}
        {view === "forgot_password" && resetStep === "request" && (
          <form onSubmit={handleRequestPasswordReset} className="space-y-4">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed">
              Enter your registered account email. We will send you a secure 6-digit verification code to reset your password.
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Registered Account Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none focus:ring-1 focus:ring-navy-900"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-gold-400 hover:bg-gold-500 text-navy-950 font-extrabold text-sm tracking-wide transition-all shadow-md flex items-center justify-center space-x-2"
            >
              {loading ? <span>Sending Code...</span> : <><span>Send Reset Code</span><KeyRound className="w-4 h-4" /></>}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setView("login");
                  setLoginStep("credentials");
                  setError(null);
                  setSuccess(null);
                }}
                className="text-xs font-semibold text-slate-500 hover:text-navy-950 flex items-center justify-center space-x-1 mx-auto"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </button>
            </div>
          </form>
        )}

        {view === "forgot_password" && resetStep === "verify_reset" && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            {/* Quick-fill helper for development / demonstration */}
            {devOtp && (
              <div className="p-2.5 bg-gold-50 border border-gold-300 rounded-lg flex items-center justify-between text-xs text-navy-950">
                <div className="flex items-center space-x-1.5">
                  <Sparkles className="w-4 h-4 text-gold-600" />
                  <span>Dev Reset Code: <strong className="font-mono text-sm tracking-wider">{devOtp}</strong></span>
                </div>
                <button
                  type="button"
                  onClick={() => setResetOtp(devOtp)}
                  className="px-2 py-1 text-[11px] font-bold bg-gold-400 hover:bg-gold-500 text-navy-950 rounded shadow-xs"
                >
                  Fill Code
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                6-Digit Reset Code
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={resetOtp}
                onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="w-full text-center tracking-widest font-mono text-xl py-2.5 rounded-lg border border-slate-300 focus:border-navy-900 focus:outline-none font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || resetOtp.length !== 6}
              className="w-full py-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm tracking-wide transition-all shadow-md flex items-center justify-center space-x-2"
            >
              {loading ? (
                <span>Updating Password...</span>
              ) : (
                <>
                  <span>Reset Password & Sign In</span>
                  <CheckCircle2 className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setView("login");
                  setLoginStep("credentials");
                  setError(null);
                  setSuccess(null);
                }}
                className="text-xs font-semibold text-slate-500 hover:text-navy-950 flex items-center justify-center space-x-1 mx-auto"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Cancel & Back to Sign In</span>
              </button>
            </div>
          </form>
        )}

        {/* Global Footer: Link to Register */}
        <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-bold text-navy-900 hover:text-gold-600 hover:underline">
            Register Here
          </Link>
        </div>

      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-navy-900"></div>
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}
