import { useEffect, useState } from 'react';
import { Plus, Save, Sliders, Trash2, X } from 'lucide-react';
import type { CompanyRules } from './types';

interface RulesEditorProps {
  companySlug: string;
  initialRules: Partial<CompanyRules>;
  onSaved: () => Promise<void>;
  onToast: (message: string) => void;
}

/**
 * Editable company policy and escalation rules form wired directly to the live agent engine.
 */
export function RulesEditor({ companySlug, initialRules, onSaved, onToast }: RulesEditorProps) {
  const [aiResolve, setAiResolve] = useState<string[]>(initialRules.ai_may_resolve_alone ?? []);
  const [alwaysEscalate, setAlwaysEscalate] = useState<string[]>(
    initialRules.always_escalate ?? [],
  );
  const [tone, setTone] = useState(initialRules.tone ?? '');
  const [hours, setHours] = useState(initialRules.hours ?? '');
  const [contacts, setContacts] = useState<Array<{ name: string; role: string; phone: string }>>(
    initialRules.escalation_contacts ?? [],
  );
  const [maxRetries, setMaxRetries] = useState(initialRules.max_failed_understandings ?? 2);
  const [silenceSeconds, setSilenceSeconds] = useState(initialRules.silence_seconds ?? 6);

  const [newAiTag, setNewAiTag] = useState('');
  const [newEscTag, setNewEscTag] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAiResolve(initialRules.ai_may_resolve_alone ?? []);
    setAlwaysEscalate(initialRules.always_escalate ?? []);
    setTone(initialRules.tone ?? '');
    setHours(initialRules.hours ?? '');
    setContacts(initialRules.escalation_contacts ?? []);
    setMaxRetries(initialRules.max_failed_understandings ?? 2);
    setSilenceSeconds(initialRules.silence_seconds ?? 6);
  }, [initialRules]);

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch(`/api/companies/${companySlug}/rules`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ai_may_resolve_alone: aiResolve,
          always_escalate: alwaysEscalate,
          tone,
          hours,
          escalation_contacts: contacts,
          max_failed_understandings: Number(maxRetries) || 2,
          silence_seconds: Number(silenceSeconds) || 6,
        }),
      });
      if (!res.ok) {
        throw new Error('Failed to save rules');
      }
      await onSaved();
      onToast('Rules saved and active on the live engine immediately.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save rules');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sliders className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Runtime Policy &amp; Escalation Rules
            </h2>
            <p className="text-xs text-slate-600">
              Changes take effect immediately on live calls and WhatsApp sessions.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          {saving ? 'Saving...' : 'Save Rules'}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-2">
          <label
            htmlFor="studio-ai-resolve-input"
            className="block text-sm font-medium text-slate-900"
          >
            AI May Resolve Alone
          </label>
          <div className="flex flex-wrap gap-1.5">
            {aiResolve.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900"
              >
                {tag}
                <button
                  type="button"
                  aria-label={`Remove ${tag}`}
                  onClick={() => setAiResolve((prev) => prev.filter((t) => t !== tag))}
                  className="rounded-full p-0.5 hover:bg-emerald-200"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              id="studio-ai-resolve-input"
              type="text"
              value={newAiTag}
              onChange={(e) => setNewAiTag(e.target.value)}
              placeholder="Add intent (e.g. wifi_settings)"
              className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
            />
            <button
              type="button"
              onClick={() => {
                const v = newAiTag.trim();
                if (v && !aiResolve.includes(v)) {
                  setAiResolve((prev) => [...prev, v]);
                  setNewAiTag('');
                }
              }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="studio-always-escalate-input"
            className="block text-sm font-medium text-slate-900"
          >
            Always Escalate to Human
          </label>
          <div className="flex flex-wrap gap-1.5">
            {alwaysEscalate.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900"
              >
                {tag}
                <button
                  type="button"
                  aria-label={`Remove ${tag}`}
                  onClick={() => setAlwaysEscalate((prev) => prev.filter((t) => t !== tag))}
                  className="rounded-full p-0.5 hover:bg-amber-200"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              id="studio-always-escalate-input"
              type="text"
              value={newEscTag}
              onChange={(e) => setNewEscTag(e.target.value)}
              placeholder="Add category (e.g. billing)"
              className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
            />
            <button
              type="button"
              onClick={() => {
                const v = newEscTag.trim();
                if (v && !alwaysEscalate.includes(v)) {
                  setAlwaysEscalate((prev) => [...prev, v]);
                  setNewEscTag('');
                }
              }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="studio-rule-tone" className="block text-sm font-medium text-slate-900">
            Agent Tone
          </label>
          <input
            id="studio-rule-tone"
            type="text"
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label htmlFor="studio-rule-hours" className="block text-sm font-medium text-slate-900">
            Human Support Hours
          </label>
          <input
            id="studio-rule-hours"
            type="text"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label htmlFor="studio-rule-retries" className="block text-sm font-medium text-slate-900">
            Max Failed Understandings
          </label>
          <input
            id="studio-rule-retries"
            type="number"
            min={1}
            max={5}
            value={maxRetries}
            onChange={(e) => setMaxRetries(Number(e.target.value))}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label htmlFor="studio-rule-silence" className="block text-sm font-medium text-slate-900">
            Silence Threshold (seconds)
          </label>
          <input
            id="studio-rule-silence"
            type="number"
            min={2}
            max={30}
            value={silenceSeconds}
            onChange={(e) => setSilenceSeconds(Number(e.target.value))}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Escalation Contacts</h3>
          <button
            type="button"
            onClick={() => setContacts((prev) => [...prev, { name: '', role: '', phone: '' }])}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Contact
          </button>
        </div>

        <div className="space-y-2">
          {contacts.map((contact, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
              <input
                type="text"
                placeholder="Name"
                value={contact.name}
                onChange={(e) =>
                  setContacts((prev) =>
                    prev.map((c, i) => (i === idx ? { ...c, name: e.target.value } : c)),
                  )
                }
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              />
              <input
                type="text"
                placeholder="Role"
                value={contact.role}
                onChange={(e) =>
                  setContacts((prev) =>
                    prev.map((c, i) => (i === idx ? { ...c, role: e.target.value } : c)),
                  )
                }
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              />
              <input
                type="text"
                placeholder="Phone"
                value={contact.phone}
                onChange={(e) =>
                  setContacts((prev) =>
                    prev.map((c, i) => (i === idx ? { ...c, phone: e.target.value } : c)),
                  )
                }
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              />
              <button
                type="button"
                aria-label="Remove contact"
                onClick={() => setContacts((prev) => prev.filter((_, i) => i !== idx))}
                className="rounded-md border border-slate-300 p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
