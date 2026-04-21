// ABOUTME: Periodic digest scheduler that drains buffered logs to a DigestSink
// ABOUTME: Sink-agnostic — users supply email, Slack, HTTP, or any other delivery

import {
  drainLogs,
  formatDigest,
  type DigestFormat,
  type LogEntry,
} from "./logger";

export interface DigestSummary {
  errorCount: number;
  warnCount: number;
  infoCount: number;
}

export interface DigestPayload {
  logs: LogEntry[];
  summary: DigestSummary;
  period: string;
  format: DigestFormat;
}

export interface DigestSink {
  send(payload: DigestPayload): Promise<void>;
}

export interface SchedulerOptions {
  sink: DigestSink;
  intervalMs?: number;
  startupDelayMs?: number;
}

const DEFAULT_INTERVAL_MS = 60 * 60 * 1000;
const DEFAULT_STARTUP_DELAY_MS = 5000;

let schedulerInterval: Timer | null = null;

const buildPayload = (logs: LogEntry[]): DigestPayload => {
  const summary: DigestSummary = {
    errorCount: logs.filter((l) => l.level === "error").length,
    warnCount: logs.filter((l) => l.level === "warn").length,
    infoCount: logs.filter((l) => l.level === "info").length,
  };
  const now = new Date();
  const period = `${now.toISOString().slice(0, 16).replace("T", " ")} UTC`;
  const format = formatDigest(logs);
  return { logs, summary, period, format };
};

/**
 * Drain buffered logs and deliver them to the sink. No-ops when empty.
 * Errors thrown by sink.send are caught and logged; they never propagate.
 */
export const processDigest = async (sink: DigestSink): Promise<void> => {
  const logs = drainLogs();
  if (logs.length === 0) return;

  const payload = buildPayload(logs);

  try {
    await sink.send(payload);
  } catch (error) {
    console.error("[log-digest] sink.send failed:", error);
    console.error("[log-digest] logs that would have been sent:", logs);
  }
};

/**
 * Start the digest scheduler. Calls `sink.send` every `intervalMs`
 * (default 1 hour), and once after `startupDelayMs` (default 5 seconds,
 * pass 0 to disable the startup call). Idempotent — calling twice without
 * stopping first is a no-op and emits a warning.
 */
export const startDigestScheduler = (options: SchedulerOptions): void => {
  if (schedulerInterval) {
    console.warn("[log-digest] scheduler already running");
    return;
  }

  const intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS;
  const startupDelayMs = options.startupDelayMs ?? DEFAULT_STARTUP_DELAY_MS;
  const { sink } = options;

  schedulerInterval = setInterval(() => {
    void processDigest(sink);
  }, intervalMs);

  if (startupDelayMs > 0) {
    setTimeout(() => {
      void processDigest(sink);
    }, startupDelayMs);
  }
};

/**
 * Cancel the interval started by `startDigestScheduler`. Safe to call
 * when no scheduler is running.
 */
export const stopDigestScheduler = (): void => {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
  }
};
