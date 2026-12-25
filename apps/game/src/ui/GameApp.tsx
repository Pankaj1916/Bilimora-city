import { useEffect } from "react";
import { defaultWorldConfig } from "@virtual-bilimora/game-config";
import { GameCanvas } from "../game/GameCanvas";
import { useGameStore } from "@/store/game-store";

function Icon({ name }: { name: "play" | "settings" | "back" | "pause" }) {
  const paths = {
    play: <path d="m8 5 12 7-12 7V5Z" />,
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.8Z" />
      </>
    ),
    back: <path d="m15 18-6-6 6-6M9 12h11" />,
    pause: <path d="M8 5h3v14H8zm6 0h3v14h-3z" />,
  };
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      {paths[name]}
    </svg>
  );
}

function LoadingScreen() {
  return (
    <section className="loading-screen" role="status" aria-label="Loading Virtual Bilimora">
      <div className="loading-mark">VB</div>
      <div className="loading-copy">
        <span className="eyebrow">A WORLD IN THE MAKING</span>
        <h1>Virtual Bilimora</h1>
        <p>Preparing the landscape...</p>
      </div>
      <div className="loading-track">
        <span />
      </div>
    </section>
  );
}

function ErrorScreen() {
  return (
    <section className="error-screen" role="alert">
      <span className="eyebrow">WORLD UNAVAILABLE</span>
      <h1>This browser can’t render the 3D world.</h1>
      <p>
        Enable WebGL and hardware acceleration in a supported browser, then reload to try again.
      </p>
    </section>
  );
}

function ControlsPanel({ onClose }: { onClose: () => void }) {
  return (
    <section className="dialog-card controls-card" aria-labelledby="controls-title">
      <button className="icon-button dialog-close" aria-label="Close controls" onClick={onClose}>
        <Icon name="back" />
      </button>
      <span className="eyebrow">GETTING AROUND</span>
      <h2 id="controls-title">World controls</h2>
      <div className="control-row">
        <span>Look around</span>
        <kbd>DRAG</kbd>
      </div>
      <div className="control-row">
        <span>Move closer / further</span>
        <kbd>SCROLL</kbd>
      </div>
      <p className="dialog-note">Character movement is not part of this foundation prototype.</p>
    </section>
  );
}

function SettingsPanel({ onBack }: { onBack: () => void }) {
  const quality = useGameStore((state) => state.quality);
  const setQuality = useGameStore((state) => state.setQuality);

  return (
    <section className="dialog-card" aria-labelledby="settings-title">
      <button className="icon-button dialog-close" aria-label="Back to menu" onClick={onBack}>
        <Icon name="back" />
      </button>
      <span className="eyebrow">PREFERENCES</span>
      <h2 id="settings-title">Settings</h2>
      <label className="setting-row" htmlFor="render-quality">
        <span>
          <strong>Render quality</strong>
          <small>Balance detail and performance</small>
        </span>
        <select
          id="render-quality"
          value={quality}
          onChange={(event) => setQuality(event.target.value as typeof quality)}
        >
          <option value="low">Low</option>
          <option value="medium">Balanced</option>
          <option value="high">High</option>
        </select>
      </label>
      <p className="dialog-note">
        Visual quality updates immediately. Audio and gameplay settings are not available in Phase
        1.
      </p>
    </section>
  );
}

function MenuPanel() {
  const status = useGameStore((state) => state.status);
  const setStatus = useGameStore((state) => state.setStatus);
  const showControls = useGameStore((state) => state.showControls);
  const toggleControls = useGameStore((state) => state.toggleControls);

  return (
    <div className="menu-layout">
      <header className="topbar">
        <div className="wordmark">
          <span className="wordmark-mark">V</span> VIRTUAL <b>BILIMORA</b>
        </div>
        <span className="location-tag">
          <span className="live-dot" /> GUJARAT, INDIA
        </span>
      </header>
      <section className="hero-copy">
        <span className="eyebrow">
          <span className="eyebrow-line" /> A NEW PERSPECTIVE ON HOME
        </span>
        <h1>
          Find your way
          <br />
          to <em>Bilimora.</em>
        </h1>
        <p className="hero-description">
          A living world inspired by the rhythms, colors, and quiet beauty of South Gujarat.
        </p>
        {status === "playing" ? (
          <div className="play-state">
            <span className="eyebrow">WORLD PREVIEW</span>
            <p>Explore the prototype view by dragging to look around and scrolling to zoom.</p>
            <button className="primary-button" onClick={() => setStatus("paused")}>
              <Icon name="pause" /> Pause preview
            </button>
          </div>
        ) : status === "paused" ? (
          <div className="play-state">
            <span className="eyebrow">PREVIEW PAUSED</span>
            <p>Take a breath, then return to the world when you’re ready.</p>
            <button className="primary-button" onClick={() => setStatus("playing")}>
              <Icon name="play" /> Resume preview
            </button>
          </div>
        ) : status === "settings" ? (
          <SettingsPanel onBack={() => setStatus("mainMenu")} />
        ) : showControls ? (
          <ControlsPanel onClose={toggleControls} />
        ) : (
          <div className="menu-actions">
            <button className="primary-button" onClick={() => setStatus("playing")}>
              <Icon name="play" /> Enter the world <span className="button-arrow">↗</span>
            </button>
            <button className="secondary-button" onClick={() => setStatus("settings")}>
              <Icon name="settings" /> Settings
            </button>
            <button className="text-button" onClick={toggleControls}>
              How to explore <span>→</span>
            </button>
          </div>
        )}
      </section>
      <footer className="bottom-bar">
        <div>
          <span className="footer-label">YOUR DESTINATION</span>
          <strong>{defaultWorldConfig.worldName}</strong>
        </div>
        <div className="footer-coordinate">
          <span>20.76° N</span>
          <i /> <span>72.96° E</span>
        </div>
        <span className="version-tag">WORLD BUILD 0.1</span>
      </footer>
    </div>
  );
}

export function GameApp() {
  const status = useGameStore((state) => state.status);
  const setStatus = useGameStore((state) => state.setStatus);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && status === "playing") setStatus("paused");
      else if (event.key === "Escape" && status === "paused") setStatus("playing");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setStatus, status]);

  return (
    <main className="game-shell">
      <GameCanvas />
      <div className="scene-vignette" />
      {status === "loading" ? <LoadingScreen /> : null}
      {status === "error" ? <ErrorScreen /> : null}
      {status !== "loading" && status !== "error" ? <MenuPanel /> : null}
    </main>
  );
}
