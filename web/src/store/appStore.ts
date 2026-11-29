import { create } from 'zustand';

export interface RuntimeStatus {
  brain: 'scripted' | 'llm';
  llmKeySet: boolean;
  llmModel: string | null;
  visionMode: 'demo-photos' | 'llm';
  features: {
    freeFormPdfExtraction: boolean;
    liveVision: boolean;
    openEndedLlm: boolean;
    autoTranslation: boolean;
  };
}

export interface CompanySummary {
  id: string;
  name: string;
  slug: string;
  domain: string;
  tone: string;
  status: 'draft' | 'live';
  cardCount: number;
  openConflicts: number;
}

interface AppState {
  status: RuntimeStatus | null;
  companies: CompanySummary[];
  activeCompanySlug: string;
  demoMode: boolean;
  presenterMode: boolean;
  loading: boolean;
  error: string | null;
  setActiveCompanySlug: (slug: string) => void;
  toggleDemoMode: () => void;
  togglePresenterMode: () => void;
  fetchBootstrap: () => Promise<void>;
}

export const useAppStore = create<AppState>((set) => ({
  status: null,
  companies: [],
  activeCompanySlug: 'netbridge',
  demoMode: true,
  presenterMode: false,
  loading: false,
  error: null,
  setActiveCompanySlug: (slug) => set({ activeCompanySlug: slug }),
  toggleDemoMode: () => set((s) => ({ demoMode: !s.demoMode })),
  togglePresenterMode: () => set((s) => ({ presenterMode: !s.presenterMode })),
  fetchBootstrap: async () => {
    set({ loading: true, error: null });
    try {
      const [statusRes, companiesRes] = await Promise.all([
        fetch('/api/status'),
        fetch('/api/companies'),
      ]);
      if (!statusRes.ok || !companiesRes.ok) {
        throw new Error('Failed to load Sahayak bootstrap data');
      }
      const status = (await statusRes.json()) as RuntimeStatus;
      const companiesData = (await companiesRes.json()) as { companies: CompanySummary[] };
      set({ status, companies: companiesData.companies, loading: false });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Unable to reach server',
      });
    }
  },
}));
