import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../../database/prisma.service.js";
import { AuthService } from "./auth.service.js";

const cookieHash = (value: string) => createHash("sha256").update(value).digest("hex");

function createHarness() {
  const user = {
    id: "player-id",
    email: "player@example.com",
    username: "player",
    passwordHash: "",
    emailVerified: false,
    createdAt: new Date(),
    profile: { displayName: "Player", avatarUrl: null, bio: "" },
  };
  const calls: { cookies: Map<string, { value: string; options: object }>; cleared: string[] } = {
    cookies: new Map(),
    cleared: [],
  };
  const response = {
    cookie: (name: string, value: string, options: object) =>
      calls.cookies.set(name, { value, options }),
    clearCookie: (name: string) => calls.cleared.push(name),
  };
  const refreshRows = new Map<
    string,
    { id: string; userId: string; tokenHash: string; expiresAt: Date; revokedAt: Date | null }
  >();
  const createUser = vi.fn(async ({ data }: { data: { passwordHash: string } }) => {
    user.passwordHash = data.passwordHash;
    return { id: user.id };
  });
  const findUser = vi.fn(async (): Promise<typeof user | null> => user);
  const createEmailToken = vi.fn(async () => ({ id: "email-token" }));
  const prismaMock = {
    user: {
      create: createUser,
      findUnique: findUser,
      findUniqueOrThrow: async () => user,
      update: async () => user,
    },
    emailToken: {
      create: createEmailToken,
      findUnique: async () => null,
      update: async () => ({}),
    },
    refreshSession: {
      create: async ({
        data,
      }: {
        data: { id: string; userId: string; tokenHash: string; expiresAt: Date };
      }) => {
        refreshRows.set(data.id, { ...data, revokedAt: null });
        return data;
      },
      findUnique: async ({ where }: { where: { id: string } }) => refreshRows.get(where.id) ?? null,
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; tokenHash: string };
        data: { revokedAt: Date };
      }) => {
        const row = refreshRows.get(where.id);
        if (!row || row.tokenHash !== where.tokenHash || row.revokedAt) return { count: 0 };
        row.revokedAt = data.revokedAt;
        return { count: 1 };
      },
    },
    $transaction: async (callback: (transaction: unknown) => unknown) =>
      callback({
        refreshSession: {
          updateMany: async ({
            where,
            data,
          }: {
            where: { id: string; tokenHash: string };
            data: { revokedAt: Date };
          }) => {
            const row = refreshRows.get(where.id);
            if (!row || row.tokenHash !== where.tokenHash || row.revokedAt) return { count: 0 };
            row.revokedAt = data.revokedAt;
            return { count: 1 };
          },
          create: async ({
            data,
          }: {
            data: { id: string; userId: string; tokenHash: string; expiresAt: Date };
          }) => {
            refreshRows.set(data.id, { ...data, revokedAt: null });
            return data;
          },
        },
      }),
  };
  const service = new AuthService(prismaMock as unknown as PrismaService);
  return { service, user, calls, response, refreshRows, createUser, findUser, createEmailToken };
}

describe("AuthService", () => {
  it("hashes registration passwords and only sets HttpOnly cookie sessions", async () => {
    const { service, user, calls, response, refreshRows } = createHarness();
    const result = await service.register(
      { username: "Player", email: "PLAYER@example.com", password: "long secure password" },
      response,
    );

    expect(user.passwordHash).not.toBe("long secure password");
    const argon2 = await import("argon2");
    expect(await argon2.verify(user.passwordHash, "long secure password")).toBe(true);
    expect(result.user).toMatchObject({ id: "player-id", email: "player@example.com" });
    expect(calls.cookies.get("vb_access")?.options).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
    });
    expect(calls.cookies.get("vb_refresh")?.options).toMatchObject({
      httpOnly: true,
      path: "/api/v1/auth",
    });
    const [session] = refreshRows.values();
    expect(session?.tokenHash).not.toContain(calls.cookies.get("vb_refresh")?.value.split(".")[1]);
  });

  it("rejects invalid credentials without setting a session cookie", async () => {
    const { service, response, calls } = createHarness();
    await service.register(
      { username: "player", email: "player@example.com", password: "long secure password" },
      response,
    );
    calls.cookies.clear();
    await expect(service.login("player@example.com", "wrong password", response)).rejects.toThrow(
      "Invalid email or password",
    );
    expect(calls.cookies.size).toBe(0);
  });

  it("reports unique registration conflicts without creating a session", async () => {
    const { service, response, calls, createUser } = createHarness();
    createUser.mockRejectedValue({ code: "P2002" });
    await expect(
      service.register(
        { username: "player", email: "player@example.com", password: "long secure password" },
        response,
      ),
    ).rejects.toThrow("Email or username is already in use");
    expect(calls.cookies.size).toBe(0);
  });

  it("returns the same password-recovery response for existing and unknown emails", async () => {
    const { service, findUser, createEmailToken } = createHarness();
    findUser.mockResolvedValueOnce({
      id: "player-id",
      email: "player@example.com",
      username: "player",
      passwordHash: "",
      emailVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    findUser.mockResolvedValueOnce(null);
    const existing = await service.forgotPassword("player@example.com");
    const missing = await service.forgotPassword("missing@example.com");
    expect(existing).toEqual(missing);
    expect(createEmailToken).toHaveBeenCalledTimes(1);
  });

  it("rotates a refresh token once and stores only its hash", async () => {
    const { service, response, refreshRows } = createHarness();
    await service.register(
      { username: "player", email: "player@example.com", password: "long secure password" },
      response,
    );
    const [initial] = refreshRows.values();
    const oldSecret = "old-refresh-secret";
    if (initial) initial.tokenHash = cookieHash(oldSecret);
    const next = await service.refresh(`${initial?.id}.${oldSecret}`, response);
    expect(next.user.id).toBe("player-id");
    expect(initial?.revokedAt).toBeInstanceOf(Date);
    expect(refreshRows.size).toBe(2);
    const newest = [...refreshRows.values()].find((session) => session.revokedAt === null);
    expect(newest?.tokenHash).not.toBe(oldSecret);
    await expect(service.refresh(`${initial?.id}.${oldSecret}`, response)).rejects.toThrow();
  });

  it("revokes the current session and clears both cookies on logout", async () => {
    const { service, response, calls, refreshRows } = createHarness();
    await service.register(
      { username: "player", email: "player@example.com", password: "long secure password" },
      response,
    );
    const refresh = calls.cookies.get("vb_refresh")?.value ?? "";
    await service.logout(refresh, response);
    expect([...refreshRows.values()][0]?.revokedAt).toBeInstanceOf(Date);
    expect(calls.cleared).toEqual(["vb_access", "vb_refresh"]);
  });
});
