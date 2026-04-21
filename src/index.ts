// ABOUTME: Public entry point for @alexpricedev/log-digest
// ABOUTME: Re-exports the logger primitives, digest formatter, and scheduler

export {
  log,
  logError,
  logWarn,
  logInfo,
  drainLogs,
  getBufferSize,
  formatDigest,
} from "./logger";
export type { LogLevel, LogEntry, DigestFormat } from "./logger";

export {
  processDigest,
  startDigestScheduler,
  stopDigestScheduler,
} from "./scheduler";
export type {
  DigestSink,
  DigestPayload,
  DigestSummary,
  SchedulerOptions,
} from "./scheduler";
