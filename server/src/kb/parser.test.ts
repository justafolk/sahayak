import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseErrorTableText } from './parser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SAMPLES_DIR = path.resolve(__dirname, '..', '..', '..', 'demo-assets', 'kb-samples');

describe('parseErrorTableText', () => {
  it('parses the sample CSV file into draft error_code cards with line sources', () => {
    const csv = fs.readFileSync(path.join(SAMPLES_DIR, 'hx200-errors.csv'), 'utf8');
    const cards = parseErrorTableText(csv);

    expect(cards).toHaveLength(4);
    expect(cards[0]).toMatchObject({
      type: 'error_code',
      title: 'Error E112: PPPoE session limit reached',
      sourcePage: 4,
      source: 'pasted text, line 2',
      lineNumber: 2,
      fields: {
        code: 'E112',
        meaning: 'PPPoE session limit reached',
        source: 'pasted text, line 2',
      },
    });
    expect(cards[3]!.fields.code).toBe('E410');
    expect(cards[3]!.source).toBe('pasted text, line 5');
  });

  it('parses the sample Markdown table into draft error_code cards', () => {
    const md = fs.readFileSync(path.join(SAMPLES_DIR, 'hx200-errors.md'), 'utf8');
    const cards = parseErrorTableText(md);

    expect(cards).toHaveLength(4);
    expect(cards[0]).toMatchObject({
      type: 'error_code',
      title: 'Error E112: PPPoE session limit reached',
      sourcePage: 4,
      source: 'pasted text, line 3',
      lineNumber: 3,
    });
    expect(cards[1]!.fields.code).toBe('E215');
    expect(cards[2]!.fields.code).toBe('E320');
  });

  it('handles quoted CSV fields and tables without a header row', () => {
    const raw = [
      'E901,"Link down, optical power low","Check patch cord, then escalate"',
      'E902,DNS timeout,Restart router',
    ].join('\n');

    const cards = parseErrorTableText(raw);
    expect(cards).toHaveLength(2);
    expect(cards[0]!.fields.meaning).toBe('Link down, optical power low');
    expect(cards[0]!.fields.action).toBe('Check patch cord, then escalate');
    expect(cards[0]!.source).toBe('pasted text, line 1');
    expect(cards[1]!.source).toBe('pasted text, line 2');
  });
});
