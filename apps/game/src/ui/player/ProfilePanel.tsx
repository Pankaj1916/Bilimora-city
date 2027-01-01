import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest, type Player, type SavedGameState } from "@/services/api-client";
import { useAuthStore } from "@/store/auth-store";

interface ProfileData extends Player {
  profile: NonNullable<Player["profile"]>;
}

export function ProfilePanel({ onBack }: { onBack: () => void }) {
  const player = useAuthStore((state) => state.player);
  const setPlayer = useAuthStore((state) => state.setPlayer);
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState("");
  const profileQuery = useQuery({
    queryKey: ["player", "profile"],
    queryFn: () => apiRequest<ProfileData>("/player/profile"),
  });
  const saveQuery = useQuery({
    queryKey: ["player", "game-state"],
    queryFn: () => apiRequest<SavedGameState | null>("/player/game-state"),
  });
  const updateMutation = useMutation({
    mutationFn: (body: { displayName: string; username: string; bio: string }) =>
      apiRequest<ProfileData>("/player/profile", { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: (profile) => {
      queryClient.setQueryData(["player", "profile"], profile);
      if (player) setPlayer({ ...player, ...profile });
      setNotice("Profile saved.");
    },
  });
  const avatarMutation = useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.set("avatar", file);
      return apiRequest<ProfileData["profile"]>("/player/avatar", { method: "POST", body: form });
    },
    onSuccess: (profile) => {
      queryClient.setQueryData<ProfileData>(["player", "profile"], (current) =>
        current ? { ...current, profile } : current,
      );
      if (player) setPlayer({ ...player, profile });
      setNotice("Avatar updated.");
    },
  });
  const verificationMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ sent: boolean }>("/auth/verification/resend", { method: "POST" }),
    onSuccess: () => setNotice("If delivery is configured, a verification link has been sent."),
  });

  const profile = profileQuery.data;
  return (
    <section className="dialog-card profile-card" aria-labelledby="profile-title">
      <button className="icon-button dialog-close" aria-label="Back to menu" onClick={onBack}>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        >
          <path d="m15 18-6-6 6-6M9 12h11" />
        </svg>
      </button>
      <span className="eyebrow">YOUR ACCOUNT</span>
      <h2 id="profile-title">Player profile</h2>
      {profileQuery.isPending ? <p className="dialog-note">Loading your profile…</p> : null}
      {profileQuery.error ? (
        <p className="auth-error" role="alert">
          Could not load profile. Refresh to retry.
        </p>
      ) : null}
      {profile ? (
        <>
          <div className="profile-identity">
            {profile.profile?.avatarUrl ? (
              <img src={profile.profile.avatarUrl} alt={`${profile.username} avatar`} />
            ) : (
              <span className="profile-avatar-placeholder">
                {profile.username.slice(0, 1).toUpperCase()}
              </span>
            )}
            <div>
              <strong>@{profile.username}</strong>
              <span>Level {saveQuery.data?.playerLevel ?? 1}</span>
            </div>
            <label className="avatar-upload-button">
              Change avatar
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                aria-label="Upload avatar"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (!file) return;
                  if (file.size > 5 * 1024 * 1024) {
                    setNotice("Choose an image smaller than 5 MB.");
                    return;
                  }
                  avatarMutation.mutate(file);
                  event.currentTarget.value = "";
                }}
              />
            </label>
          </div>
          <form
            className="profile-form"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              updateMutation.mutate({
                displayName: String(form.get("displayName") ?? ""),
                username: String(form.get("username") ?? ""),
                bio: String(form.get("bio") ?? ""),
              });
            }}
          >
            <label>
              Display name
              <input
                name="displayName"
                defaultValue={profile.profile?.displayName ?? profile.username}
                maxLength={40}
                required
              />
            </label>
            <label>
              Username
              <input
                name="username"
                defaultValue={profile.username}
                minLength={3}
                maxLength={24}
                pattern="[A-Za-z0-9_]+"
                required
              />
            </label>
            <label>
              Bio
              <textarea
                name="bio"
                defaultValue={profile.profile?.bio ?? ""}
                maxLength={280}
                rows={3}
              />
            </label>
            <div className="profile-details">
              <span>
                Email <strong>{profile.email}</strong>
              </span>
              <span>
                Verification <strong>{profile.emailVerified ? "Verified" : "Not verified"}</strong>
              </span>
              <span>
                Joined <strong>{new Date(profile.createdAt).toLocaleDateString()}</strong>
              </span>
              <span>
                Saved game{" "}
                <strong>
                  {saveQuery.data
                    ? new Date(saveQuery.data.savedAt).toLocaleString()
                    : "Not started"}
                </strong>
              </span>
              {saveQuery.data ? (
                <span>
                  Experience <strong>{saveQuery.data.experience} XP</strong>
                </span>
              ) : null}
            </div>
            {!profile.emailVerified ? (
              <button
                className="text-button"
                type="button"
                onClick={() => verificationMutation.mutate()}
                disabled={verificationMutation.isPending}
              >
                {verificationMutation.isPending ? "Sending…" : "Resend verification email"}
              </button>
            ) : null}
            {notice ? (
              <p className="auth-success" role="status">
                {notice}
              </p>
            ) : null}
            {updateMutation.error || avatarMutation.error || verificationMutation.error ? (
              <p className="auth-error" role="alert">
                {
                  (updateMutation.error ?? avatarMutation.error ?? verificationMutation.error)
                    ?.message
                }
              </p>
            ) : null}
            <button
              className="primary-button auth-submit"
              type="submit"
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending ? "Saving…" : "Save profile"}
            </button>
          </form>
        </>
      ) : null}
    </section>
  );
}
