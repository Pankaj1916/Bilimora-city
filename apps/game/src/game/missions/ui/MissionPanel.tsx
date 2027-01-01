import { useEffect } from "react";
import type {
  MissionDefinition,
  MissionListItem,
  PlayerMission,
  PlayerProgression,
} from "@virtual-bilimora/shared-types";
import { useMissionStore } from "../stores/mission-store";

const tabs = ["available", "active", "completed", "failed"] as const;

function formatCategory(category: string): string {
  return category.replaceAll("-", " ");
}

function playerMissionFor(mission: MissionListItem, attempts: PlayerMission[]) {
  return (
    attempts
      .filter(({ mission: definition }) => definition.id === mission.mission.id)
      .sort((a, b) => b.attempt - a.attempt)[0] ?? mission.currentAttempt
  );
}

function statusLabel(status: MissionListItem["status"]): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function MissionPanel({
  definitions,
  missions,
  progression,
  loading,
  error,
  pending,
  onRetry,
  onAccept,
  onAbandon,
  onTrack,
}: {
  definitions: MissionListItem[];
  missions: PlayerMission[];
  progression: PlayerProgression | null;
  loading: boolean;
  error: unknown;
  pending: boolean;
  onRetry: () => void;
  onAccept: (id: string) => void;
  onAbandon: (id: string) => void;
  onTrack: (id: string) => void;
}) {
  const selectedTab = useMissionStore((state) => state.selectedTab);
  const selectedMissionId = useMissionStore((state) => state.selectedMissionId);
  const setSelectedTab = useMissionStore((state) => state.setSelectedTab);
  const selectMission = useMissionStore((state) => state.selectMission);
  const closeJournal = useMissionStore((state) => state.closeJournal);
  const visible = definitions.filter(({ status }) =>
    selectedTab === "available"
      ? status === "available" || status === "locked"
      : status === selectedTab,
  );
  const selected =
    visible.find(({ mission }) => mission.id === selectedMissionId) ?? visible[0] ?? null;
  const playerMission = selected ? playerMissionFor(selected, missions) : null;
  const progressById = new Map(
    (playerMission?.objectives ?? []).map((objective) => [objective.objectiveId, objective]),
  );

  useEffect(() => {
    if (!selectedMissionId || visible.some(({ mission }) => mission.id === selectedMissionId)) {
      return;
    }
    selectMission(visible[0]?.mission.id ?? null);
  }, [selectedMissionId, selectMission, visible]);

  return (
    <div className="mission-dialog-backdrop">
      <section
        className="mission-journal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mission-journal-title"
      >
        <header className="mission-journal-header">
          <div>
            <span className="eyebrow">VIRTUAL BILIMORA</span>
            <h2 id="mission-journal-title">Mission journal</h2>
          </div>
          <button
            className="mission-close"
            onClick={closeJournal}
            aria-label="Close mission journal"
          >
            ×
          </button>
        </header>
        <div className="mission-progression" aria-label="Player progression">
          <span>
            Level <strong>{progression?.level ?? 1}</strong>
          </span>
          <span>
            <strong>{progression?.experience ?? 0}</strong> XP
          </span>
          <span>
            <strong>{progression?.completedMissionCount ?? 0}</strong> missions complete
          </span>
        </div>
        <div className="mission-tabs" role="tablist" aria-label="Mission status">
          {tabs.map((tab) => (
            <button
              key={tab}
              role="tab"
              aria-selected={selectedTab === tab}
              className={selectedTab === tab ? "is-selected" : ""}
              onClick={() => setSelectedTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
        {loading ? (
          <p className="mission-message" role="status">
            Loading missions…
          </p>
        ) : null}
        {error ? (
          <div className="mission-message" role="alert">
            <p>{error instanceof Error ? error.message : "Missions could not be loaded."}</p>
            <button className="mission-action mission-action-secondary" onClick={onRetry}>
              Retry
            </button>
          </div>
        ) : null}
        {!loading && !error && definitions.length === 0 ? (
          <p className="mission-message">No mission definitions are available yet.</p>
        ) : null}
        {!loading && !error && definitions.length > 0 ? (
          <div className="mission-journal-body">
            <nav className="mission-list" aria-label={`${selectedTab} missions`}>
              {visible.map((item) => (
                <button
                  key={item.mission.id}
                  className={`mission-list-item ${selected?.mission.id === item.mission.id ? "is-selected" : ""}`}
                  onClick={() => selectMission(item.mission.id)}
                >
                  <span className={`mission-status-dot status-${item.status}`} />
                  <span>
                    <strong>{item.mission.title}</strong>
                    <small>
                      {formatCategory(item.mission.category)} · {statusLabel(item.status)}
                    </small>
                  </span>
                </button>
              ))}
              {visible.length === 0 ? (
                <p className="mission-empty">No missions in this tab.</p>
              ) : null}
            </nav>
            <MissionDetail
              definition={selected?.mission ?? null}
              status={selected?.status ?? null}
              playerMission={playerMission}
              progressById={progressById}
              pending={pending}
              onAccept={onAccept}
              onAbandon={onAbandon}
              onTrack={onTrack}
            />
          </div>
        ) : null}
        <footer className="mission-journal-footer">Press J or Escape to close</footer>
      </section>
    </div>
  );
}

function MissionDetail({
  definition,
  status,
  playerMission,
  progressById,
  pending,
  onAccept,
  onAbandon,
  onTrack,
}: {
  definition: MissionDefinition | null;
  status: MissionListItem["status"] | null;
  playerMission: PlayerMission | null;
  progressById: Map<string, NonNullable<PlayerMission["objectives"][number]>>;
  pending: boolean;
  onAccept: (id: string) => void;
  onAbandon: (id: string) => void;
  onTrack: (id: string) => void;
}) {
  if (!definition || !status) return <div className="mission-detail mission-empty-detail" />;
  const isActive = playerMission?.status === "active";
  return (
    <article className="mission-detail">
      <div className="mission-detail-meta">
        <span>{formatCategory(definition.category)}</span>
        <span>{definition.difficulty}</span>
        <span>{definition.estimatedMinutes} min</span>
      </div>
      <h3>{definition.title}</h3>
      <p className="mission-description">{definition.description}</p>
      <div className="mission-reward">
        <span>Experience reward</span>
        <strong>+{definition.rewards.experience} XP</strong>
      </div>
      {definition.prerequisites.length > 0 ? (
        <p className="mission-prerequisites">
          Requirements: {definition.prerequisites.join(", ").replaceAll("-", " ")}
        </p>
      ) : null}
      <div className="mission-objectives">
        <h4>Objectives</h4>
        {definition.objectives.map((objective) => {
          const progress = progressById.get(objective.id);
          const objectiveStatus = progress?.status ?? "pending";
          return (
            <div className={`mission-objective status-${objectiveStatus}`} key={objective.id}>
              <span aria-hidden="true">{objectiveStatus === "completed" ? "✓" : "○"}</span>
              <div>
                <strong>{objective.description}</strong>
                <small>
                  {progress
                    ? `${progress.currentProgress} / ${progress.requiredProgress}`
                    : "Not started"}
                </small>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mission-detail-actions">
        {isActive ? (
          <>
            <button
              className="mission-action"
              disabled={pending || playerMission.tracked}
              onClick={() => onTrack(definition.id)}
            >
              {playerMission.tracked ? "Currently tracked" : "Track mission"}
            </button>
            {definition.abandonable ? (
              <button
                className="mission-action mission-action-secondary"
                disabled={pending}
                onClick={() => onAbandon(definition.id)}
              >
                Abandon
              </button>
            ) : null}
          </>
        ) : status === "available" || status === "failed" ? (
          <button
            className="mission-action"
            disabled={pending}
            onClick={() => onAccept(definition.id)}
          >
            {status === "failed" ? "Retry mission" : "Accept mission"}
          </button>
        ) : status === "locked" ? (
          <p className="mission-locked">Complete the requirements to unlock this mission.</p>
        ) : status === "completed" ? (
          definition.repeatable ? (
            <button
              className="mission-action"
              disabled={pending}
              onClick={() => onAccept(definition.id)}
            >
              Start a new attempt
            </button>
          ) : (
            <span className="mission-completed-label">Mission completed</span>
          )
        ) : null}
      </div>
    </article>
  );
}
