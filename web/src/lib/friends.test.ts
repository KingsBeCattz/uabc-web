import { afterEach, describe, expect, it, vi } from "vitest";

const previousPath = process.env.RUTA_DB_PATH;

afterEach(() => {
  if (previousPath === undefined) delete process.env.RUTA_DB_PATH;
  else process.env.RUTA_DB_PATH = previousPath;
  vi.resetModules();
});

describe("friends helpers", () => {
  it("enforces one friendship pair and lists accepted friends", async () => {
    process.env.RUTA_DB_PATH = ":memory:";
    vi.resetModules();
    const { db } = await import("./db");
    const {
      createFriendRequest,
      friendshipBetween,
      listFriends,
      respondFriendRequest,
    } = await import("./friends");

    const insert = db().prepare("INSERT INTO users (id, name, email, password_hash, salt, username, campus, faculty) VALUES (?, ?, ?, 'x', 'x', ?, ?, ?)");
    insert.run("a", "Ana", "ana@test.invalid", "ana", "Tijuana", "Ingeniería");
    insert.run("b", "Beto", "beto@test.invalid", "beto", "Tijuana", "Ingeniería");
    insert.run("c", "Carla", "carla@test.invalid", "carla", "Mexicali", "Humanidades");

    const first = await createFriendRequest("a", "b");
    await expect(createFriendRequest("a", "b")).rejects.toMatchObject({ status: 409 });
    await expect(createFriendRequest("b", "a")).rejects.toMatchObject({ status: 409 });

    expect(await friendshipBetween("a", "b")).toMatchObject({ id: first.id, status: "pending" });
    await respondFriendRequest(first.id, "b", true);
    expect(await listFriends("a")).toEqual([
      expect.objectContaining({ id: "b", username: "beto", friendship_id: first.id }),
    ]);
    expect(await listFriends("b")).toEqual([
      expect.objectContaining({ id: "a", username: "ana", friendship_id: first.id }),
    ]);

    await respondFriendRequest(first.id, "a", false);
    expect(await friendshipBetween("a", "b")).toBeUndefined();
    expect(await listFriends("a")).toEqual([]);
  });

  it("prefers same campus and faculty for suggestions", async () => {
    process.env.RUTA_DB_PATH = ":memory:";
    vi.resetModules();
    const { db } = await import("./db");
    const { createFriendRequest, listFriendSuggestions, respondFriendRequest } = await import("./friends");

    const insert = db().prepare("INSERT INTO users (id, name, email, password_hash, salt, username, campus, faculty) VALUES (?, ?, ?, 'x', 'x', ?, ?, ?)");
    insert.run("me", "Yo", "me@test.invalid", "yo", "Tijuana", "Ingeniería");
    insert.run("same", "Misma", "same@test.invalid", "misma", "Tijuana", "Ingeniería");
    insert.run("campus", "Campus", "campus@test.invalid", "campus", "Tijuana", "Artes");
    insert.run("other", "Otra", "other@test.invalid", "otra", "Mexicali", "Derecho");
    insert.run("friend", "Amiga", "friend@test.invalid", "amiga", "Tijuana", "Ingeniería");

    const request = await createFriendRequest("me", "friend");
    await respondFriendRequest(request.id, "friend", true);

    const suggestions = await listFriendSuggestions("me", 8);
    expect(suggestions.map((item) => item.id)).toEqual(["same", "campus", "other"]);
  });

  it("restricts wall reads and posts to self or friends", async () => {
    process.env.RUTA_DB_PATH = ":memory:";
    vi.resetModules();
    const { db } = await import("./db");
    const {
      createFriendRequest,
      createWallPost,
      listWallPosts,
      respondFriendRequest,
    } = await import("./friends");

    const insert = db().prepare("INSERT INTO users (id, name, email, password_hash, salt, username) VALUES (?, ?, ?, 'x', 'x', ?)");
    insert.run("owner", "Owner", "owner@test.invalid", "owner");
    insert.run("friend", "Friend", "friend@test.invalid", "friend");
    insert.run("stranger", "Stranger", "stranger@test.invalid", "stranger");

    await createWallPost("owner", "owner", "Hola muro");
    expect(await listWallPosts("owner", "owner")).toHaveLength(1);
    expect(await listWallPosts("owner", "stranger")).toEqual([]);
    await expect(createWallPost("owner", "stranger", "No debería")).rejects.toMatchObject({ status: 403 });

    const friendship = await createFriendRequest("friend", "owner");
    await respondFriendRequest(friendship.id, "owner", true);
    const post = await createWallPost("owner", "friend", "Desde un amigo");
    expect((await listWallPosts("owner", "friend")).map((item) => item.id)).toContain(post.id);
  });
});
