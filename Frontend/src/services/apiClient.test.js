import { AxiosError } from "axios";
import { describe, expect, test, vi } from "vitest";
import { createApiClient } from "./apiClient";

/** A pretend server: only the token "new" is accepted. */
const createServer = ({ refreshWorks = true } = {}) => {
  const calls = [];
  const adapter = async (config) => {
    calls.push(config.url);
    const reply = (status, data = {}) => {
      const response = { status, data, config, headers: {} };
      if (status >= 400) throw new AxiosError("failed", "ERR", config, null, response);
      return response;
    };

    if (config.url === "/auth/csrf") return reply(200, { csrfToken: "csrf-value" });
    if (config.url === "/auth/refresh") {
      const allowed = refreshWorks && config.headers["X-CSRF-Token"] === "csrf-value";
      return allowed ? reply(200, { token: "new" }) : reply(401);
    }
    return config.headers.Authorization === "Bearer new" ? reply(200) : reply(401);
  };

  const client = createApiClient({ adapter });
  client.setToken("old");
  const count = (url) => calls.filter((call) => call === url).length;
  return { client, count };
};

describe("apiClient", () => {
  test("renews an expired token once for requests made together", async () => {
    const { client, count } = createServer();

    const replies = await Promise.all([client.http.get("/a"), client.http.get("/b")]);

    expect(replies.map((reply) => reply.status)).toEqual([200, 200]);
    expect(count("/auth/refresh")).toBe(1);
  });

  test("reports the end of a session that cannot be renewed", async () => {
    const { client } = createServer({ refreshWorks: false });
    const onEnd = vi.fn();
    client.setSessionEndHandler(onEnd);

    await expect(client.http.get("/a")).rejects.toMatchObject({ response: { status: 401 } });
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  test("does not try to renew after a wrong password", async () => {
    const { client, count } = createServer();

    await expect(client.http.post("/auth/login", {})).rejects.toBeDefined();
    expect(count("/auth/refresh")).toBe(0);
  });
});
