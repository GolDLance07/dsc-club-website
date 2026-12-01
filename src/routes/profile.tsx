import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Navbar } from "@/components/sections/Navbar";
import { FooterSection } from "@/components/sections/FooterSection";
import { useAuth } from "@/context/AuthContext";
import { MemberProfileView } from "@/components/admin/MemberProfileView";
import { LogOut, RefreshCw, User, AlertCircle } from "lucide-react";
import "@/components/pages/AdminPanel.css";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Your Profile — DSC Club VITB" },
      {
        name: "description",
        content: "View and update your Data Science Club VIT Bhopal member profile and photo.",
      },
    ],
  }),
  component: ProfileRoute,
});

function ProfileRoute() {
  const { user, loading, error: authError, signInWithGoogle, signOut } = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const [localError, setLocalError] = useState("");

  const handleGoogleSignIn = async () => {
    setLocalError("");
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setLocalError(err instanceof Error ? err.message : "Failed to sign in with Google.");
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-900">
      <Navbar />
      <main className="relative pt-24 sm:pt-28 pb-20 px-4 sm:px-8 max-w-5xl mx-auto">
        <div className="admin-page-container">
          {loading ? (
            <div className="flex min-h-[360px] items-center justify-center">
              <div className="flex items-center gap-3 text-[#0052cc] font-mono text-xs">
                <RefreshCw className="size-4 animate-spin" />
                <span>Loading Your Profile...</span>
              </div>
            </div>
          ) : !user ? (
            <div className="max-w-md mx-auto p-8 rounded-3xl bg-white border border-slate-200 shadow-sm text-left">
              <div className="flex items-center justify-between mb-4">
                <div className="inline-flex size-12 items-center justify-center rounded-2xl bg-blue-50 border border-blue-200 text-[#0052cc]">
                  <User className="size-6" />
                </div>
                <img src="/DSClogo.png" alt="DSC VIT Bhopal" className="h-10 w-auto object-contain" />
              </div>

              <h1 className="text-2xl font-display font-bold text-slate-900 mb-1">
                Your Club Profile
              </h1>
              <p className="text-xs text-slate-600 mb-6 leading-relaxed">
                Sign in with the university email added to your club roster to view your team, role, and upload your profile photo.
              </p>

              {(localError || authError) && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{localError || authError}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="w-full py-3.5 px-4 rounded-xl bg-[#0052cc] text-white font-bold text-xs hover:bg-blue-700 transition-all cursor-pointer shadow-sm flex items-center justify-center gap-2.5 disabled:opacity-50"
              >
                {signingIn ? (
                  <>
                    <RefreshCw className="size-4 animate-spin" />
                    <span>Connecting with Google...</span>
                  </>
                ) : (
                  <span>Sign In with Google to View Profile</span>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-6">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900">
                    Your Profile
                  </h1>
                  <p className="text-xs text-slate-600 font-mono mt-1">
                    Signed in as: <strong className="text-slate-900">{user.email}</strong>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={signOut}
                  className="px-4 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="size-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>

              <MemberProfileView userEmail={user.email || ""} />
            </div>
          )}
        </div>
      </main>
      <FooterSection />
    </div>
  );
}

export default ProfileRoute;
