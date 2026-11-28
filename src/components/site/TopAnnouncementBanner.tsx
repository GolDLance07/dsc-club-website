import React, { useState, useEffect } from "react";
import { getSystemSettings, SETTINGS_CHANGED_EVENT } from "@/lib/firebase/settings";

export const TopAnnouncementBanner: React.FC = () => {
  const [headline, setHeadline] = useState<string>("");
  const [enabled, setEnabled] = useState<boolean>(false);
  const [dismissed, setDismissed] = useState<boolean>(false);

  // Announcement settings live in Firestore /system_settings/global (public read).
  const syncBanner = async () => {
    try {
      const settings = await getSystemSettings();
      setHeadline(settings.announcementHeadline || "");
      setEnabled(Boolean(settings.showAnnouncement && settings.announcementHeadline));
    } catch {
      setEnabled(false);
    }
  };

  useEffect(() => {
    syncBanner();

    const handleSettingsChange = () => {
      syncBanner();
    };

    window.addEventListener(SETTINGS_CHANGED_EVENT, handleSettingsChange);
    return () => window.removeEventListener(SETTINGS_CHANGED_EVENT, handleSettingsChange);
  }, []);

  if (!enabled || !headline || dismissed) {
    return null;
  }

  return (
    <div
      style={{
        position: "sticky",
        top: 0,
        left: 0,
        width: "100%",
        zIndex: 9999,
        background: "#0052cc",
        borderBottom: "1px solid #004099",
        boxShadow: "0 2px 10px rgba(0, 82, 204, 0.15)",
        color: "#ffffff",
        fontSize: "13px",
        fontWeight: 600,
        padding: "10px 16px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "12px",
        textAlign: "center",
      }}
    >
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          color: "#ffffff",
          letterSpacing: "0.02em",
        }}
      >
        <span style={{ animation: "pulse 2s infinite" }}>⚡</span>
        {headline}
      </span>

      <button
        type="button"
        onClick={() => setDismissed(true)}
        style={{
          background: "none",
          border: "none",
          color: "rgba(255, 255, 255, 0.8)",
          fontSize: "16px",
          fontWeight: "bold",
          cursor: "pointer",
          padding: "0 6px",
          lineHeight: 1,
          transition: "color 0.2s ease",
        }}
        title="Dismiss announcement"
        onMouseEnter={(e) => (e.currentTarget.style.color = "#ffffff")}
        onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(255, 255, 255, 0.8)")}
      >
        ×
      </button>
    </div>
  );
};

export default TopAnnouncementBanner;
