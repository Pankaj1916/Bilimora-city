import { useMissionStore } from "../stores/mission-store";

export function MissionCompleteScreen() {
  const completion = useMissionStore((state) => state.completionNotice);
  const dismiss = useMissionStore((state) => state.dismissMissionComplete);
  if (!completion) return null;
  return (
    <div className="mission-complete-backdrop">
      <section
        className="mission-complete-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mission-complete-title"
      >
        <span className="mission-complete-emblem" aria-hidden="true">
          ✦
        </span>
        <span className="eyebrow">NEW PROGRESS</span>
        <h2 id="mission-complete-title">Mission complete</h2>
        <p>{completion.missionTitle}</p>
        <strong>+{completion.experience} XP</strong>
        <button className="mission-action" onClick={dismiss}>
          Continue exploring
        </button>
      </section>
    </div>
  );
}
