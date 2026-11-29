export interface ParsedErrorCard {
  type: 'error_code';
  title: string;
  fields: {
    code: string;
    meaning: string;
    action: string;
    source: string;
  };
  sourcePage: number | null;
  snippet: string;
  source: string;
  lineNumber: number;
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function splitMarkdownRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isMarkdownSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') && !trimmed.includes('-')) {
    return false;
  }
  const stripped = trimmed.replace(/\|/g, '').trim();
  return stripped.length > 0 && /^[-:\s]+$/.test(stripped);
}

interface ColumnMap {
  code: number;
  meaning: number;
  action: number;
  page: number | null;
}

function detectHeaderColumns(cells: string[]): ColumnMap | null {
  const normalized = cells.map((c) => c.toLowerCase().replace(/[^a-z0-9_]/g, ''));
  const codeIdx = normalized.findIndex((c) =>
    ['code', 'errorcode', 'error', 'errcode', 'id'].includes(c),
  );
  const meaningIdx = normalized.findIndex((c) =>
    ['meaning', 'description', 'message', 'symptom', 'cause', 'issue'].includes(c),
  );
  const actionIdx = normalized.findIndex((c) =>
    ['action', 'resolution', 'fix', 'steps', 'remedy'].includes(c),
  );
  const pageIdx = normalized.findIndex((c) => ['page', 'sourcepage', 'pg'].includes(c));

  if (codeIdx !== -1 && (meaningIdx !== -1 || actionIdx !== -1)) {
    return {
      code: codeIdx,
      meaning: meaningIdx !== -1 ? meaningIdx : 1,
      action: actionIdx !== -1 ? actionIdx : 2,
      page: pageIdx !== -1 ? pageIdx : null,
    };
  }
  return null;
}

/**
 * Parse a pasted CSV or Markdown error-code table into draft error_code KB card payloads.
 */
export function parseErrorTableText(text: string): ParsedErrorCard[] {
  const lines = text.split(/\r?\n/);
  const isMarkdown = lines.some((l) => l.trim().startsWith('|') && l.trim().endsWith('|'));

  let colMap: ColumnMap = { code: 0, meaning: 1, action: 2, page: 3 };
  let headerConsumed = false;
  const results: ParsedErrorCard[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i]!.trim();
    const lineNumber = i + 1;

    if (!raw) continue;
    if (isMarkdown && isMarkdownSeparator(raw)) continue;

    const cells = isMarkdown ? splitMarkdownRow(raw) : splitCsvLine(raw);
    if (cells.length < 2) continue;

    if (!headerConsumed) {
      const detected = detectHeaderColumns(cells);
      if (detected) {
        colMap = detected;
        headerConsumed = true;
        continue;
      }
      headerConsumed = true;
    }

    const code = (cells[colMap.code] ?? '').trim();
    const meaning = (cells[colMap.meaning] ?? '').trim();
    const action = (cells[colMap.action] ?? '').trim() || 'Escalate to support team.';
    const rawPage = colMap.page !== null ? (cells[colMap.page] ?? '').trim() : '';
    const parsedPage = rawPage && /^\d+$/.test(rawPage) ? Number.parseInt(rawPage, 10) : null;

    if (!code || !meaning) continue;

    const source = `pasted text, line ${lineNumber}`;
    results.push({
      type: 'error_code',
      title: `Error ${code}: ${meaning}`,
      fields: {
        code,
        meaning,
        action,
        source,
      },
      sourcePage: parsedPage,
      snippet: `${code} — ${meaning}. ${action} (${source})`,
      source,
      lineNumber,
    });
  }

  return results;
}
