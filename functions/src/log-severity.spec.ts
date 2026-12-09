import { afterAll, describe, expect, it, vi } from 'vitest';

// Stands in for the real console from before anything is imported: the
// logging library keeps the console methods it finds when it first loads,
// and writes every entry through them. `written` is therefore what a console
// call in the functions finally puts on stdout or stderr.
const sink = vi.hoisted(() => {
  const methods = ['debug', 'info', 'log', 'warn', 'error'] as const;
  const written: unknown[][] = [];
  const originals = methods.map((method) => console[method]);
  for (const method of methods) {
    console[method] = (...args: unknown[]) => {
      written.push(args);
    };
  }
  return {
    written,
    restore: () => {
      methods.forEach((method, i) => (console[method] = originals[i]));
    },
  };
});

// The entry point every deployed function is loaded through.
import './index';

interface LogEntry {
  severity: string;
  message: string;
}

/** The single JSON line `call` wrote, parsed. */
function entryOf(call: () => void): LogEntry {
  sink.written.length = 0;
  call();
  expect(sink.written).toHaveLength(1);
  const [line] = sink.written;
  expect(line).toHaveLength(1);
  return JSON.parse(line[0] as string) as LogEntry;
}

// Cloud Logging takes an entry's severity from the JSON it is written as. A
// plain console line has none, so an errors-only view shows a failed call
// without the line that says why (found on 2026-12-09, when submitIssue could
// not read its secret).
describe('what the functions write to the log', () => {
  afterAll(() => sink.restore());

  it.each([
    ['error', 'ERROR'],
    ['warn', 'WARNING'],
    ['log', 'INFO'],
  ] as const)(
    'writes a console.%s call as one %s entry',
    (method, severity) => {
      const entry = entryOf(() => console[method]('Sync failed for', 'u1'));

      expect(entry).toEqual({ severity, message: 'Sync failed for u1' });
    }
  );

  // Most failures are logged as console.error('what failed:', error).
  it('keeps the reason and stack of a logged error in the same entry', () => {
    const entry = entryOf(() =>
      console.error('Error deleting group:', new Error('boom'))
    );

    expect(entry.severity).toBe('ERROR');
    expect(entry.message).toMatch(/^Error deleting group: Error: boom\n\s+at /);
  });
});
