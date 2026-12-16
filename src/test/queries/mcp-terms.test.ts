// @vitest-environment node
import { execSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createClan } from "@/lib/queries/clans";
import { TERMS_VERSION } from "@/lib/termsVersion";

import { adminClient, createTestUser, type TestUser } from "../supabase-helpers";

describe("MCP: phải đồng ý điều khoản mới dùng được công cụ", () => {
  let user: TestUser;
  let handleHttp: (req: Request) => Promise<Response>;
  const token = `gpt_${randomBytes(32).toString("base64url")}`;

  const call = async () => {
    const res = await handleHttp(
      new Request("http://localhost/mcp", {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_clan_info", arguments: {} } }),
      }),
    );
    expect(res.status).toBe(200);
    return (await res.json()) as { result: { isError: boolean; content: { text: string }[] } };
  };

  beforeAll(async () => {
    const jwt = /^JWT_SECRET="(.*)"$/m.exec(execSync("npx supabase status -o env", { stdio: ["ignore", "pipe", "ignore"] }).toString())?.[1];
    process.env.SUPABASE_URL = process.env.VITE_SUPABASE_URL;
    process.env.SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY;
    process.env.JWT_SECRET = jwt;
    // Đường dẫn để trong biến: tsc của app không kéo mã máy chủ MCP (môi trường khác) vào kiểm kiểu.
    const handlerPath = "../../../mcp-server/src/handler";
    ({ handleHttp } = await import(/* @vite-ignore */ handlerPath));
    user = await createTestUser({ displayName: "McpTerms" });
    const clan = await createClan({ name: "Họ MCP" }, user.id, user.client);
    const { error } = await adminClient().from("api_tokens").insert({
      clan_id: clan.id,
      user_id: user.id,
      name: "test",
      token_hash: createHash("sha256").update(token).digest("hex"),
      token_prefix: token.slice(0, 8),
      scope: "read",
      expires_at: new Date(Date.now() + 3_600_000).toISOString(),
    });
    if (error) throw error;
  }, 60_000);
  afterAll(async () => {
    await adminClient().auth.admin.deleteUser(user.id);
  });

  it("chưa đồng ý thì bị từ chối, đồng ý rồi thì chạy", async () => {
    const before = await call();
    expect(before.result.isError).toBe(true);
    expect(before.result.content[0].text).toContain("chưa đồng ý");
    expect(before.result.content[0].text).not.toContain("Họ MCP");

    const client = user.client as unknown as { rpc: (fn: string, args: object) => Promise<{ error: unknown }> };
    expect((await client.rpc("terms_accept", { p_version: TERMS_VERSION })).error).toBeNull();

    const after = await call();
    expect(after.result.isError).toBe(false);
    expect(after.result.content[0].text).toContain("Họ MCP");
  });
});
