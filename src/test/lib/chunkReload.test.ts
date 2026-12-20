// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const fail = () => window.dispatchEvent(new Event("vite:preloadError"));

describe("reloadOnStaleChunk", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.resetModules();
  });

  it("tải lại một lần khi file của bản cũ không còn", async () => {
    const { reloadOnStaleChunk, isReloadingForUpdate } = await import("@/lib/chunkReload");
    const reload = vi.fn();
    const stop = reloadOnStaleChunk(reload);
    fail();
    fail();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(isReloadingForUpdate()).toBe(true);
    stop();
  });

  it("vừa tải lại mà vẫn lỗi thì không tải lại nữa", async () => {
    sessionStorage.setItem("chunk-reload-at", String(Date.now() - 5000));
    const { reloadOnStaleChunk, isReloadingForUpdate } = await import("@/lib/chunkReload");
    const reload = vi.fn();
    const stop = reloadOnStaleChunk(reload);
    fail();
    expect(reload).not.toHaveBeenCalled();
    expect(isReloadingForUpdate()).toBe(false);
    stop();
  });
});
