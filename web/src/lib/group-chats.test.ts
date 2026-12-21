import { afterEach, describe, expect, it, vi } from "vitest";

const previousPath = process.env.RUTA_DB_PATH;

afterEach(() => {
  if (previousPath === undefined) delete process.env.RUTA_DB_PATH;
  else process.env.RUTA_DB_PATH = previousPath;
  vi.resetModules();
});

describe("group chats management", () => {
  it("permite al creador renombrar y a cualquiera salir", async () => {
    process.env.RUTA_DB_PATH = ":memory:";
    vi.resetModules();
    const { db } = await import("./db");
    const {
      createGroupChat,
      leaveGroupChat,
      renameGroupChat,
      listGroupMembers,
      groupInfoFor,
    } = await import("./group-chats");
    const database = db();
    const user = database.prepare("INSERT INTO users (id, name, email, password_hash, salt) VALUES (?, ?, ?, 'x', 'x')");
    user.run("owner", "Owner", "owner@test.invalid");
    user.run("friend", "Friend", "friend@test.invalid");
    user.run("other", "Other", "other@test.invalid");
    database.prepare("INSERT INTO friendships (id, requester_id, addressee_id, status) VALUES (?, ?, ?, 'accepted')")
      .run("f1", "owner", "friend");
    database.prepare("INSERT INTO friendships (id, requester_id, addressee_id, status) VALUES (?, ?, ?, 'accepted')")
      .run("f2", "owner", "other");

    const group = await createGroupChat("owner", "Proyecto", ["friend"]);
    expect(group?.name).toBe("Proyecto");
    expect(group?.created_by).toBe("owner");

    const renamed = await renameGroupChat(group!.id, "owner", "Proyecto 2");
    expect(renamed?.name).toBe("Proyecto 2");

    await expect(renameGroupChat(group!.id, "friend", "Hack")).rejects.toThrow(/creó el grupo/);

    await leaveGroupChat(group!.id, "friend");
    const members = await listGroupMembers(group!.id, "owner");
    expect(members?.map((item) => item.id)).toEqual(["owner"]);

    await leaveGroupChat(group!.id, "owner");
    expect(await groupInfoFor(group!.id, "owner")).toBeNull();
  });
});
