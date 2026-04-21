// ABOUTME: Tests for the in-memory log buffer and digest formatter
// ABOUTME: Verifies buffering, draining, level helpers, and format output

import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
  drainLogs,
  formatDigest,
  getBufferSize,
  log,
  logError,
  logInfo,
  logWarn,
} from "./logger";

describe("logger", () => {
  beforeEach(() => {
    drainLogs();
  });

  afterEach(() => {
    drainLogs();
  });

  describe("log", () => {
    it("adds entries to the buffer", () => {
      expect(getBufferSize()).toBe(0);

      log("info", "Test", "Test message");

      expect(getBufferSize()).toBe(1);
    });

    it("stores log entry with correct properties", () => {
      const beforeTime = new Date();
      log("error", "Category", "Error message", { key: "value" });
      const afterTime = new Date();

      const logs = drainLogs();

      expect(logs).toHaveLength(1);
      expect(logs[0]!.level).toBe("error");
      expect(logs[0]!.category).toBe("Category");
      expect(logs[0]!.message).toBe("Error message");
      expect(logs[0]!.data).toEqual({ key: "value" });
      expect(logs[0]!.timestamp.getTime()).toBeGreaterThanOrEqual(
        beforeTime.getTime(),
      );
      expect(logs[0]!.timestamp.getTime()).toBeLessThanOrEqual(
        afterTime.getTime(),
      );
    });

    it("handles logs without data", () => {
      log("warn", "Category", "Warning message");

      const logs = drainLogs();

      expect(logs[0]!.data).toBeUndefined();
    });
  });

  describe("convenience methods", () => {
    it("logError logs with error level", () => {
      logError("Cat", "Error msg");

      const logs = drainLogs();
      expect(logs[0]!.level).toBe("error");
    });

    it("logWarn logs with warn level", () => {
      logWarn("Cat", "Warn msg");

      const logs = drainLogs();
      expect(logs[0]!.level).toBe("warn");
    });

    it("logInfo logs with info level", () => {
      logInfo("Cat", "Info msg");

      const logs = drainLogs();
      expect(logs[0]!.level).toBe("info");
    });
  });

  describe("drainLogs", () => {
    it("returns all buffered logs", () => {
      log("info", "A", "Message 1");
      log("error", "B", "Message 2");
      log("warn", "C", "Message 3");

      const logs = drainLogs();

      expect(logs).toHaveLength(3);
      expect(logs[0]!.message).toBe("Message 1");
      expect(logs[1]!.message).toBe("Message 2");
      expect(logs[2]!.message).toBe("Message 3");
    });

    it("clears the buffer after draining", () => {
      log("info", "Test", "Message");
      expect(getBufferSize()).toBe(1);

      drainLogs();

      expect(getBufferSize()).toBe(0);
    });

    it("returns empty array when buffer is empty", () => {
      const logs = drainLogs();

      expect(logs).toEqual([]);
    });
  });

  describe("formatDigest", () => {
    it("handles empty logs", () => {
      const result = formatDigest([]);

      expect(result.html).toContain("No logs to report");
      expect(result.text).toBe("No logs to report.");
    });

    it("includes summary counts", () => {
      log("error", "A", "Error 1");
      log("error", "B", "Error 2");
      log("warn", "C", "Warning 1");
      log("info", "D", "Info 1");

      const result = formatDigest(drainLogs());

      expect(result.html).toContain("2 errors");
      expect(result.html).toContain("1 warning");
      expect(result.html).toContain("1 info");
      expect(result.text).toContain("2 errors");
      expect(result.text).toContain("1 warning");
      expect(result.text).toContain("1 info");
    });

    it("includes log messages in output", () => {
      log("error", "TestCat", "Test error message");

      const result = formatDigest(drainLogs());

      expect(result.html).toContain("TestCat");
      expect(result.html).toContain("Test error message");
      expect(result.text).toContain("TestCat");
      expect(result.text).toContain("Test error message");
    });

    it("includes data in output when present", () => {
      log("info", "Cat", "Message", { orderId: "123", count: 5 });

      const result = formatDigest(drainLogs());

      expect(result.html).toContain("orderId");
      expect(result.html).toContain("123");
      expect(result.text).toContain("orderId");
      expect(result.text).toContain("123");
    });

    it("formats timestamp as 'YYYY-MM-DD HH:MM:SS'", () => {
      log("info", "Cat", "Message");

      const result = formatDigest(drainLogs());

      expect(result.html).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
      expect(result.text).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
    });
  });
});
