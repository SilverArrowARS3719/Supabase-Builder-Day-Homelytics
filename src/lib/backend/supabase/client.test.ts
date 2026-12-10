import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("supabase clients", () => {
  it("keeps the service role key out of the browser client and Next public env", () => {
    const client = readFileSync(new URL("./client.ts", import.meta.url), "utf8");
    const config = readFileSync(new URL("../../../../next.config.ts", import.meta.url), "utf8");
    expect(client).not.toContain("SERVICE_ROLE");
    expect(config).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(config).toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  });
});
