import { describe, it, expect, vi, beforeEach, afterEach, type MockedFunction } from "vitest";
import { api } from "@/lib/api";

describe("api client", () => {
  it("creates an api object with expected methods", () => {
    expect(api.health).toBeDefined();
    expect(api.listEvaluations).toBeDefined();
    expect(api.createEvaluation).toBeDefined();
    expect(api.getRun).toBeDefined();
    expect(api.listMetrics).toBeDefined();
    expect(api.listAttackDefinitions).toBeDefined();
    expect(api.listAttackRuns).toBeDefined();
    expect(api.streamEvents).toBeDefined();
    expect(api.streamProgress).toBeDefined();
  });

  it("streamEvents returns EventSource", () => {
    const source = api.streamEvents("test-run-id");
    expect(source).toBeDefined();
    expect(source.readyState).toBeDefined();
    source.close();
  });

  it("streamProgress returns EventSource", () => {
    const source = api.streamProgress("test-run-id");
    expect(source).toBeDefined();
    expect(source.readyState).toBeDefined();
    source.close();
  });
});

describe("API request Authorization header", () => {
  let fetchSpy: MockedFunction<typeof fetch>;
  let originalFetch: typeof global.fetch;

  beforeEach(() => {
    originalFetch = global.fetch;
    fetchSpy = vi.fn<typeof fetch>().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ status: "ok" }),
      headers: new Headers({ "content-type": "application/json" }),
    } as unknown as Response);
    global.fetch = fetchSpy;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    localStorage.removeItem("redops-access-token");
  });

  it("sends Authorization Bearer header when token exists", async () => {
    localStorage.setItem("redops-access-token", "test-jwt-token");

    await api.health();

    expect(fetchSpy).toHaveBeenCalledOnce();
    const [, options] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect((options.headers as Headers).get("Authorization")).toBe("Bearer test-jwt-token");
  });

  it("does not send Authorization header when token is missing", async () => {
    localStorage.removeItem("redops-access-token");

    await api.health();

    expect(fetchSpy).toHaveBeenCalledOnce();
    const [, options] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect((options.headers as Headers).get("Authorization")).toBeNull();
  });

  it("does not fabricate Authorization header for empty token", async () => {
    localStorage.removeItem("redops-access-token");

    await api.health();

    const [, options] = fetchSpy.mock.calls[0] as [string, RequestInit];
    const authHeader = (options.headers as Headers).get("Authorization");
    expect(authHeader).toBeNull();
  });
});

describe("SSE URL correctness", () => {
  it("streamEvents uses /api/v1 prefix in URL", () => {
    const source = api.streamEvents("run-123");
    const url = (source as EventSource).url;
    expect(url).toContain("/api/v1/runs/run-123/events/stream");
    source.close();
  });

  it("streamProgress uses /api/v1 prefix in URL", () => {
    const source = api.streamProgress("run-456");
    const url = (source as EventSource).url;
    expect(url).toContain("/api/v1/runs/run-456/progress/stream");
    source.close();
  });

  it("streamEvents URL contains /api/v1 prefix before run path", () => {
    const source = api.streamEvents("run-789");
    const url = (source as EventSource).url;
    expect(url).toMatch(/\/api\/v1\/runs\/run-789\/events\/stream$/);
    source.close();
  });
});

describe("SSE authentication", () => {
  let fetchSpy: MockedFunction<typeof fetch>;
  let originalFetch: typeof global.fetch;

  beforeEach(() => {
    originalFetch = global.fetch;
    fetchSpy = vi.fn<typeof fetch>().mockResolvedValue({
      ok: true,
      body: {
        getReader: () => ({
          read: () => Promise.resolve({ done: true, value: undefined }),
        }),
      },
      headers: new Headers(),
    } as unknown as Response);
    global.fetch = fetchSpy;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    localStorage.removeItem("redops-access-token");
  });

  it("SSE connection includes Authorization header when token exists", async () => {
    localStorage.setItem("redops-access-token", "sse-test-token");

    const source = api.streamEvents("run-auth");
    await new Promise((r) => setTimeout(r, 10));

    expect(fetchSpy).toHaveBeenCalledOnce();
    const [url, options] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/api/v1/runs/run-auth/events/stream");
    expect((options.headers as Record<string, string>)["Authorization"]).toBe(
      "Bearer sse-test-token",
    );
    source.close();
  });

  it("dispatches message events to EventTarget listeners", async () => {
    const read = vi
      .fn()
      .mockResolvedValueOnce({
        done: false,
        value: new TextEncoder().encode("data: hello\\n\\n"),
      })
      .mockResolvedValueOnce({ done: true, value: undefined });
    fetchSpy.mockResolvedValue({
      ok: true,
      body: { getReader: () => ({ read }) },
      headers: new Headers(),
    } as unknown as Response);

    const source = api.streamEvents("run-listener");
    const removedListener = vi.fn<(event: MessageEvent) => void>();
    const listener = vi.fn<(event: MessageEvent) => void>();
    source.addEventListener("message", removedListener);
    source.removeEventListener("message", removedListener);
    source.addEventListener("message", listener);

    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(removedListener).not.toHaveBeenCalled();
    expect(listener).toHaveBeenCalledOnce();
    expect(listener.mock.calls[0]?.[0].data).toBe("hello");
    source.close();
  });

  it("SSE connection does not send Authorization when token missing", async () => {
    localStorage.removeItem("redops-access-token");

    const source = api.streamEvents("run-noauth");
    await new Promise((r) => setTimeout(r, 10));

    expect(fetchSpy).toHaveBeenCalledOnce();
    const [, options] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect((options.headers as Record<string, string>)["Authorization"]).toBeUndefined();
    source.close();
  });
});
