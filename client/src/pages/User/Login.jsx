import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import { signInWithPopup, signOut } from "firebase/auth";
import { auth, googleProvider } from "../../config/firebase-config";
import { googleSignup } from "../../api/auth";
import { useAuth } from "../../context/AuthContext";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import MainLogo from "../../assets/main-logo-user.png";

const Login = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isAuthenticated()) navigate("/profile");
  }, [navigate, isAuthenticated]);

  const handleGoogleAuthClick = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await signInWithPopup(auth, googleProvider);
      const response = await googleSignup(data.user.email, data.user.displayName, data.user.uid);
      console.log("User registered successfully:", response);
      // The server may have just granted admin via a custom claim; refresh the
      // token so the new claim is present immediately (no manual re-login).
      try {
        const fresh = await auth.currentUser?.getIdToken(true);
        if (fresh) localStorage.setItem("token", fresh);
      } catch { /* ignore */ }
      navigate("/profile");
    } catch (error) {
      console.error("Error during Google sign-up:", error);
      const code = error?.code || "";
      let msg = "Couldn't sign you in with Google. Please try again.";
      if (code === "auth/unauthorized-domain") {
        msg = "Sign-in isn't enabled for this site yet. Please try again later or contact support.";
      } else if (code === "auth/popup-blocked") {
        msg = "Your browser blocked the sign-in pop-up. Please allow pop-ups for this site and try again.";
      } else if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        msg = "Sign-in was cancelled. Please try again.";
      } else if (code === "auth/network-request-failed") {
        msg = "Network error. Check your connection and try again.";
      }
      setError(msg);
      try { await signOut(auth); } catch { /* ignore */ }
      localStorage.removeItem("token");
      localStorage.removeItem("uid");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-cream text-ink">
      <Navbar />
      <div className="flex-1 flex items-center justify-center px-5 py-12 md:py-20">
        <div className="w-full max-w-[520px] text-center flex flex-col items-center gap-5 animate-rise">
          <img src={MainLogo} alt="SmartTemp" className="h-9 [filter:brightness(0)] opacity-90" />
          <p className="max-w-[380px] text-bodytext text-[17px] mt-3 m-0">Sign in to access your templates, downloads and saved content.</p>

          {error && (
            <div className="w-full flex items-start gap-2.5 text-left p-4 rounded-[14px] bg-errBg border border-errBorder animate-shake">
              <AlertCircle size={18} className="shrink-0 mt-0.5 text-err" />
              <div>
                <p className="font-semibold text-errInk text-sm m-0">We couldn't sign you in</p>
                <p className="text-errText text-sm mt-0.5 m-0">{error}</p>
              </div>
            </div>
          )}

          <button
            onClick={handleGoogleAuthClick}
            disabled={loading}
            className="mt-3 w-full h-[60px] rounded-full border border-ink bg-paper text-ink flex items-center justify-center gap-3.5 font-semibold text-[16px] hover:shadow-[6px_6px_0_#0E1A3A] hover:-translate-x-[3px] hover:-translate-y-[3px] active:translate-x-0 active:translate-y-0 active:shadow-none transition-all disabled:opacity-60"
          >
            <svg className="w-5 h-5" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path fill="#4285F4" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"/>
              <path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"/>
              <path fill="#FBBC05" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"/>
              <path fill="#1976D2" d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571c-1.724,1.32-3.873,2.028-6.232,2.028c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44c12.432,0,22.862-8.388,25.28-20.138C47.077,22.478,47.077,21.76,47.077,21.76z"/>
            </svg>
            {loading ? "Signing in with Google..." : "Sign in with Google"}
          </button>

          <p className="mt-2 font-mono text-[11px] tracking-[.04em] text-faint">
            By continuing, you agree to our Terms of Service and Privacy Policy
          </p>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Login;
