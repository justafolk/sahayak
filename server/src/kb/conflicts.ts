import crypto from 'node:crypto';
import type Database from 'better-sqlite3';

interface ConflictRecord {
  id: string;
  company_id: string;
  card_a_id: string;
  card_b_id: string | null;
  question: string;
  option_a: string;
  option_b: string;
  status: 'open' | 'resolved';
  resolution: string | null;
  resolved_by: string | null;
  at: string;
}

interface CardRecord {
  id: string;
  company_id: string;
  product_id: string | null;
  type: string;
  title: string;
  fields_json: string;
  source_doc_id: string | null;
  source_page: number | null;
  snippet: string;
  status: string;
  approver: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

function extractHoldSeconds(resolution: string): number {
  const match = resolution.match(/\b(\d+)\s*(?:s|sec|secs|second|seconds)?\b/i);
  if (match && match[1]) {
    const val = Number.parseInt(match[1], 10);
    if (val > 0) return val;
  }
  return 10;
}

/**
 * Resolve an open KB conflict, update the target card, bump its version, and record kb_versions.
 */
export function resolveConflict(
  db: Database.Database,
  conflictId: string,
  resolution: string,
  resolvedBy = 'Studio Reviewer',
): {
  conflict: ConflictRecord;
  card: CardRecord;
} {
  const conflict = db
    .prepare(`SELECT * FROM conflicts WHERE id = ?`)
    .get(conflictId) as ConflictRecord | undefined;

  if (!conflict) {
    throw new Error(`Conflict not found: ${conflictId}`);
  }

  const card = db
    .prepare(`SELECT * FROM kb_cards WHERE id = ?`)
    .get(conflict.card_a_id) as CardRecord | undefined;

  if (!card) {
    throw new Error(`Conflict target card not found: ${conflict.card_a_id}`);
  }

  const now = new Date().toISOString();
  const resolvedSeconds = extractHoldSeconds(resolution);

  let fields: Record<string, unknown> = {};
  try {
    fields = JSON.parse(card.fields_json) as Record<string, unknown>;
  } catch {
    fields = {};
  }

  const updatedFields: Record<string, unknown> = {
    ...fields,
    holdSeconds: resolvedSeconds,
  };

  if (Array.isArray(updatedFields.steps) && updatedFields.steps.length > 0) {
    const firstStep = updatedFields.steps[0] as Record<string, string>;
    updatedFields.steps = [
      {
        en: `Confirm you want to erase custom Wi-Fi settings, then hold the reset pin for ${resolvedSeconds} seconds.`,
        hi: `कन्फर्म करें कि आप Wi-Fi सेटिंग्स रीसेट करना चाहते हैं, फिर रीसेट पिन को ${resolvedSeconds} सेकंड दबाए रखें।`,
        mr: `तुम्हाला Wi-Fi सेटिंग्ज रीसेट करायच्या आहेत याची खात्री करा, नंतर रीसेट पिन ${resolvedSeconds} सेकंद दाबून ठेवा.`,
        ...(firstStep ? {} : {}),
      },
      ...updatedFields.steps.slice(1),
    ];
  }

  const newVersion = card.version + 1;
  const updatedFieldsJson = JSON.stringify(updatedFields);
  const updatedSnippet = `Resolved (${resolvedBy}): Hold reset pin for ${resolvedSeconds} seconds.`;

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE conflicts
       SET status = 'resolved', resolution = ?, resolved_by = ?, at = ?
       WHERE id = ?`,
    ).run(resolution, resolvedBy, now, conflictId);

    db.prepare(
      `UPDATE kb_cards
       SET fields_json = ?, snippet = ?, status = 'verified', approver = ?, version = ?, updated_at = ?
       WHERE id = ?`,
    ).run(updatedFieldsJson, updatedSnippet, resolvedBy, newVersion, now, card.id);

    db.prepare(
      `INSERT INTO kb_versions (id, card_id, version, fields_json, changed_by, reason, at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      `ver_${card.id}_v${newVersion}_${crypto.randomUUID().slice(0, 6)}`,
      card.id,
      newVersion,
      updatedFieldsJson,
      resolvedBy,
      `Resolved conflict: ${resolution}`,
      now,
    );
  });

  tx();

  const updatedConflict = db
    .prepare(`SELECT * FROM conflicts WHERE id = ?`)
    .get(conflictId) as ConflictRecord;
  const updatedCard = db
    .prepare(`SELECT * FROM kb_cards WHERE id = ?`)
    .get(card.id) as CardRecord;

  return { conflict: updatedConflict, card: updatedCard };
}
