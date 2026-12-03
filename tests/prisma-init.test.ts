import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const client = {
    user: { findMany: vi.fn(async () => []) },
    $connect: vi.fn(),
  };
  return {
    client,
    adapter: vi.fn(function () {}),
    constructor: vi.fn(function () { return client; }),
  };
});

vi.mock("dotenv/config", () => ({}));
vi.mock("@prisma/adapter-mariadb", () => ({ PrismaMariaDb: mocks.adapter }));
vi.mock("@/generated/prisma/client", () => ({ PrismaClient: mocks.constructor }));

describe("Prisma runtime initialization", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    for (const key of ["DATABASE_HOST", "DATABASE_USER", "DATABASE_NAME", "DATABASE_PASSWORD", "DATABASE_PORT", "DATABASE_SSL"]) {
      vi.stubEnv(key, undefined);
    }
  });

  afterEach(() => vi.unstubAllEnvs());

  it("imports without build-time database secrets but rejects a query without runtime config", async () => {
    const { prisma } = await import("@/lib/prisma");
    expect(mocks.constructor).not.toHaveBeenCalled();
    expect(() => prisma.user.findMany()).toThrow("DATABASE_HOST wajib dikonfigurasi.");
    expect(mocks.constructor).not.toHaveBeenCalled();
  });

  it("uses runtime configuration, reuses the client and binds client methods", async () => {
    const { prisma } = await import("@/lib/prisma");
    vi.stubEnv("DATABASE_HOST", "example.tidbcloud.com");
    vi.stubEnv("DATABASE_PORT", "4000");
    vi.stubEnv("DATABASE_USER", "test-user");
    vi.stubEnv("DATABASE_PASSWORD", "test-password");
    vi.stubEnv("DATABASE_NAME", "test-db");
    mocks.client.$connect.mockImplementation(function (this: unknown) {
      expect(this).toBe(mocks.client);
      return Promise.resolve();
    });

    await prisma.user.findMany();
    const connect = prisma.$connect;
    await connect();
    await prisma.user.findMany();

    expect(mocks.adapter).toHaveBeenCalledWith(expect.objectContaining({ ssl: true, port: 4000 }));
    expect(mocks.constructor).toHaveBeenCalledTimes(1);
    expect(mocks.client.user.findMany).toHaveBeenCalledTimes(2);
  });
});
