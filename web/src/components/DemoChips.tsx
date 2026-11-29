import { Camera, MessageSquarePlus, AlertTriangle } from 'lucide-react';
import { useAppStore } from '../store/appStore';

interface DemoChipsProps {
  agentState: string;
  onSendText: (text: string, confidence?: number) => void;
  onSendPhoto: (demoPhotoId: string) => void;
  disabled?: boolean;
}

interface ChipItem {
  label: string;
  text: string;
  confidence?: number;
}

function getSuggestedUtterances(companySlug: string, agentState: string): ChipItem[] {
  if (companySlug === 'washwell') {
    return [
      { label: 'Washer shows E3 error', text: 'My washing machine shows E3 error' },
      { label: 'Done, working now', text: 'done, working now' },
    ];
  }
  if (companySlug === 'tasknest') {
    return [
      { label: 'My sync is stuck', text: 'My sync is stuck' },
      { label: "I can't log in", text: "I can't log in to TaskNest" },
      { label: 'Done, working now', text: 'done, working now' },
    ];
  }

  if (agentState === 'VISION_CONFIRM') {
    return [
      { label: 'haan (confirm)', text: 'haan' },
      { label: 'हो (Marathi confirm)', text: 'हो' },
      { label: 'nahi (wrong)', text: 'nahi' },
    ];
  }

  if (agentState.startsWith('STEP_')) {
    return [
      { label: 'ho gaya', text: 'ho gaya' },
      { label: 'ab chal raha hai', text: 'ab chal raha hai' },
      { label: 'abhi bhi nahi chal raha', text: 'abhi bhi nahi chal raha' },
    ];
  }

  if (agentState === 'VERIFY') {
    return [
      { label: 'ab chal raha hai', text: 'ab chal raha hai' },
      { label: 'nahi chal raha', text: 'nahi chal raha' },
    ];
  }

  return [
    {
      label: 'WiFi nahi chal raha, laal light jal rahi hai',
      text: 'WiFi nahi chal raha, laal light jal rahi hai.',
    },
    {
      label: 'माझं इंटरनेट बंद आहे, लाल दिवा लागला आहे',
      text: 'माझं इंटरनेट बंद आहे, लाल दिवा लागला आहे.',
    },
    {
      label: 'मला माणसाशी बोलायचं आहे',
      text: 'मला माणसाशी बोलायचं आहे',
    },
    {
      label: 'mujhe insaan se baat karni hai',
      text: 'mujhe insaan se baat karni hai',
    },
  ];
}

const ERROR_CHIPS: ChipItem[] = [
  { label: '[noise]', text: '[noise]', confidence: 0.25 },
  { label: '[silence]', text: '[silence]' },
  { label: 'Can I open the router?', text: 'Can I open the router?' },
  { label: 'OTP is 483921', text: 'My billing is wrong and OTP is 483921' },
  { label: 'DTH no signal (out of KB)', text: 'My DTH shows no signal' },
];

const DEMO_PHOTOS: Array<{ id: string; label: string }> = [
  { id: 'router_label', label: 'router_label' },
  { id: 'router_internet_red', label: 'router_internet_red' },
  { id: 'router_los_red', label: 'router_los_red' },
  { id: 'router_blurry', label: 'router_blurry' },
  { id: 'washer_e3', label: 'washer_e3' },
  { id: 'tasknest_sync_error', label: 'tasknest_sync_error' },
];

/**
 * Tappable suggested utterances, error-path chips, and demo photos when Demo mode is enabled.
 */
export function DemoChips({
  agentState,
  onSendText,
  onSendPhoto,
  disabled = false,
}: DemoChipsProps) {
  const { demoMode, activeCompanySlug } = useAppStore();
  if (!demoMode) return null;

  const utterances = getSuggestedUtterances(activeCompanySlug, agentState);

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
      <div>
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <MessageSquarePlus className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
          <span>Demo Utterances</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {utterances.map((chip) => (
            <button
              key={chip.label}
              type="button"
              disabled={disabled}
              onClick={() => onSendText(chip.text, chip.confidence)}
              className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-medium text-teal-950 hover:bg-teal-100 disabled:opacity-50"
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Camera className="h-3.5 w-3.5 text-purple-700" aria-hidden="true" />
          <span>Demo Photos</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {DEMO_PHOTOS.map((photo) => (
            <button
              key={photo.id}
              type="button"
              disabled={disabled}
              onClick={() => onSendPhoto(photo.id)}
              className="rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1.5 font-mono text-xs font-medium text-purple-950 hover:bg-purple-100 disabled:opacity-50"
            >
              {photo.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
          <span>Error Paths</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ERROR_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              disabled={disabled}
              onClick={() => onSendText(chip.text, chip.confidence)}
              className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-950 hover:bg-amber-100 disabled:opacity-50"
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
