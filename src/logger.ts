// ABOUTME: In-memory log buffer and entry formatting for digest delivery
// ABOUTME: Exposes level-based helpers, drain semantics, and an HTML/text formatter

export type LogLevel = "error" | "warn" | "info";

export interface LogEntry {
  timestamp: Date;
  level: LogLevel;
  category: string;
  message: string;
  data?: Record<string, unknown>;
}

export interface DigestFormat {
  html: string;
  text: string;
}

const logBuffer: LogEntry[] = [];

/**
 * Add an entry to the log buffer. Also mirrors the entry to the console
 * (console.error / console.warn / console.log by level) for immediate visibility.
 */
export const log = (
  level: LogLevel,
  category: string,
  message: string,
  data?: Record<string, unknown>,
): void => {
  const entry: LogEntry = {
    timestamp: new Date(),
    level,
    category,
    message,
    data,
  };

  logBuffer.push(entry);

  const prefix = `[${category}]`;
  const dataStr = data ? ` ${JSON.stringify(data)}` : "";

  if (level === "error") {
    console.error(`${prefix} ${message}${dataStr}`);
  } else if (level === "warn") {
    console.warn(`${prefix} ${message}${dataStr}`);
  } else {
    console.log(`${prefix} ${message}${dataStr}`);
  }
};

export const logError = (
  category: string,
  message: string,
  data?: Record<string, unknown>,
): void => log("error", category, message, data);

export const logWarn = (
  category: string,
  message: string,
  data?: Record<string, unknown>,
): void => log("warn", category, message, data);

export const logInfo = (
  category: string,
  message: string,
  data?: Record<string, unknown>,
): void => log("info", category, message, data);

/**
 * Drain all buffered logs and clear the buffer.
 */
export const drainLogs = (): LogEntry[] => {
  const logs = [...logBuffer];
  logBuffer.length = 0;
  return logs;
};

/**
 * Current buffer size. Useful for monitoring or tests.
 */
export const getBufferSize = (): number => logBuffer.length;

/**
 * Render a set of logs as HTML + plain text. Suitable for email bodies,
 * Slack blocks, HTTP webhook payloads, or anywhere else a human-readable
 * digest is useful.
 */
export const formatDigest = (logs: LogEntry[]): DigestFormat => {
  if (logs.length === 0) {
    return {
      html: "<p>No logs to report.</p>",
      text: "No logs to report.",
    };
  }

  const errorCount = logs.filter((l) => l.level === "error").length;
  const warnCount = logs.filter((l) => l.level === "warn").length;
  const infoCount = logs.filter((l) => l.level === "info").length;

  const levelColors: Record<LogLevel, string> = {
    error: "#dc2626",
    warn: "#d97706",
    info: "#2563eb",
  };

  const levelBgColors: Record<LogLevel, string> = {
    error: "#fef2f2",
    warn: "#fffbeb",
    info: "#eff6ff",
  };

  const rows = logs
    .map((entry) => {
      const time = entry.timestamp.toISOString().replace("T", " ").slice(0, 19);
      const dataStr = entry.data ? JSON.stringify(entry.data, null, 2) : "";
      return `
        <tr style="background: ${levelBgColors[entry.level]};">
          <td style="padding: 8px; border: 1px solid #e5e7eb; font-family: monospace; font-size: 12px; white-space: nowrap;">${time}</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb; text-align: center;">
            <span style="color: ${levelColors[entry.level]}; font-weight: bold; text-transform: uppercase;">${entry.level}</span>
          </td>
          <td style="padding: 8px; border: 1px solid #e5e7eb; font-weight: 500;">${entry.category}</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb;">${entry.message}</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb; font-family: monospace; font-size: 11px; max-width: 300px; overflow: hidden; text-overflow: ellipsis;">
            ${dataStr ? `<pre style="margin: 0; white-space: pre-wrap;">${dataStr}</pre>` : "-"}
          </td>
        </tr>
      `;
    })
    .join("");

  const html = `
    <div style="margin-bottom: 20px;">
      <h3 style="margin: 0 0 10px 0;">Summary</h3>
      <p style="margin: 0;">
        <span style="color: #dc2626; font-weight: bold;">${errorCount} errors</span> |
        <span style="color: #d97706; font-weight: bold;">${warnCount} warnings</span> |
        <span style="color: #2563eb; font-weight: bold;">${infoCount} info</span>
      </p>
    </div>
    <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
      <thead>
        <tr style="background: #f3f4f6;">
          <th style="padding: 10px; border: 1px solid #e5e7eb; text-align: left;">Time (UTC)</th>
          <th style="padding: 10px; border: 1px solid #e5e7eb; text-align: center;">Level</th>
          <th style="padding: 10px; border: 1px solid #e5e7eb; text-align: left;">Category</th>
          <th style="padding: 10px; border: 1px solid #e5e7eb; text-align: left;">Message</th>
          <th style="padding: 10px; border: 1px solid #e5e7eb; text-align: left;">Data</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  `;

  const textLines = logs.map((entry) => {
    const time = entry.timestamp.toISOString().replace("T", " ").slice(0, 19);
    const dataStr = entry.data ? ` | ${JSON.stringify(entry.data)}` : "";
    return `[${time}] [${entry.level.toUpperCase()}] [${entry.category}] ${entry.message}${dataStr}`;
  });

  const text = `Summary: ${errorCount} errors, ${warnCount} warnings, ${infoCount} info\n\n${textLines.join("\n")}`;

  return { html, text };
};
