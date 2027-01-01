import { useEffect } from "react";
import { useMissionStore } from "../stores/mission-store";

export function MissionNotification() {
  const notifications = useMissionStore((state) => state.notifications);
  const dismiss = useMissionStore((state) => state.dismissNotification);
  const current = notifications[notifications.length - 1];

  useEffect(() => {
    if (!current) return;
    const timeout = window.setTimeout(() => dismiss(current.id), 5000);
    return () => window.clearTimeout(timeout);
  }, [current, dismiss]);

  if (!current) return null;
  return (
    <div
      key={current.id}
      className={`mission-toast tone-${current.tone}`}
      role="status"
      aria-live="polite"
    >
      <span aria-hidden="true">{current.tone === "reward" ? "✦" : "◆"}</span>
      <div>
        <strong>{current.title}</strong>
        <p>{current.message}</p>
      </div>
      <button onClick={() => dismiss(current.id)} aria-label="Dismiss mission notification">
        ×
      </button>
    </div>
  );
}
