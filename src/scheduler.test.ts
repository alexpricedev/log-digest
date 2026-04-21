// ABOUTME: Tests for the digest scheduler and DigestSink contract
// ABOUTME: Covers processDigest wiring, sink error handling, and start/stop lifecycle

import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { drainLogs, log } from "./logger";
import {
  processDigest,
  startDigestScheduler,
  stopDigestScheduler,
  type DigestPayload,
  type DigestSink,
} from "./scheduler";

const createRecordingSink = (): DigestSink & { calls: DigestPayload[] } => {
  const calls: DigestPayload[] = [];
  return {
    calls,
    async send(payload) {
      calls.push(payload);
    },
  };
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("processDigest", () => {
  beforeEach(() => {
    drainLogs();
  });

  afterEach(() => {
    drainLogs();
    stopDigestScheduler();
  });

  it("does not call sink when buffer is empty", async () => {
    const sink = createRecordingSink();

    await processDigest(sink);

    expect(sink.calls).toHaveLength(0);
  });

  it("drains logs and calls sink with payload", async () => {
    const sink = createRecordingSink();
    log("error", "Cat", "boom", { id: 1 });
    log("warn", "Cat", "slow");
    log("info", "Cat", "ok");

    await processDigest(sink);

    expect(sink.calls).toHaveLength(1);
    const payload = sink.calls[0]!;
    expect(payload.logs).toHaveLength(3);
    expect(payload.summary).toEqual({
      errorCount: 1,
      warnCount: 1,
      infoCount: 1,
    });
    expect(payload.format.html).toContain("boom");
    expect(payload.format.text).toContain("boom");
    expect(payload.period).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC/);
  });

  it("clears the buffer after processing", async () => {
    const sink = createRecordingSink();
    log("info", "Cat", "msg");

    await processDigest(sink);
    await processDigest(sink);

    expect(sink.calls).toHaveLength(1);
  });

  it("swallows sink errors and logs them to console", async () => {
    const errorSpy = spyOn(console, "error").mockImplementation(() => {});
    const failing: DigestSink = {
      async send() {
        throw new Error("sink down");
      },
    };
    log("info", "Cat", "msg");

    await expect(processDigest(failing)).resolves.toBeUndefined();

    const messages = errorSpy.mock.calls.map((args) => String(args[0]));
    expect(messages.some((m) => m.includes("sink.send failed"))).toBe(true);
    errorSpy.mockRestore();
  });
});

describe("startDigestScheduler", () => {
  beforeEach(() => {
    drainLogs();
    stopDigestScheduler();
  });

  afterEach(() => {
    stopDigestScheduler();
    drainLogs();
  });

  it("invokes the sink after the startup delay", async () => {
    const sink = createRecordingSink();
    log("info", "Cat", "hello");

    startDigestScheduler({
      sink,
      intervalMs: 60_000,
      startupDelayMs: 10,
    });

    await wait(50);

    expect(sink.calls.length).toBeGreaterThanOrEqual(1);
    expect(sink.calls[0]!.logs[0]!.message).toBe("hello");
  });

  it("skips the startup call when startupDelayMs is 0", async () => {
    const sink = createRecordingSink();
    log("info", "Cat", "hello");

    startDigestScheduler({
      sink,
      intervalMs: 60_000,
      startupDelayMs: 0,
    });

    await wait(30);

    expect(sink.calls).toHaveLength(0);
  });

  it("fires repeatedly on the interval", async () => {
    const sink = createRecordingSink();

    startDigestScheduler({
      sink,
      intervalMs: 20,
      startupDelayMs: 0,
    });

    log("info", "Cat", "first");
    await wait(40);
    log("info", "Cat", "second");
    await wait(40);

    expect(sink.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("is idempotent when start is called twice", async () => {
    const warnSpy = spyOn(console, "warn").mockImplementation(() => {});
    const sink = createRecordingSink();

    startDigestScheduler({
      sink,
      intervalMs: 60_000,
      startupDelayMs: 0,
    });
    startDigestScheduler({
      sink,
      intervalMs: 60_000,
      startupDelayMs: 0,
    });

    const warnings = warnSpy.mock.calls.map((args) => String(args[0]));
    expect(warnings.some((w) => w.includes("already running"))).toBe(true);
    warnSpy.mockRestore();
  });

  it("stopDigestScheduler cancels the interval", async () => {
    const sink = createRecordingSink();

    startDigestScheduler({
      sink,
      intervalMs: 20,
      startupDelayMs: 0,
    });

    stopDigestScheduler();

    log("info", "Cat", "after-stop");
    await wait(60);

    expect(sink.calls).toHaveLength(0);
  });
});
