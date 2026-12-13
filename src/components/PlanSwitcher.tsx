'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import { BadgeCheck, Crown, ShieldAlert } from 'lucide-react';
import type { PlanTier, WorkspaceSettings } from '@/types/database';
import { DEFAULT_WORKSPACE, getSupabase } from '@/lib/supabase';

const STORAGE_KEY = 'duesflow_workspace_state';
const WORKSPACE_EVENT = 'duesflow:workspace-change';

interface WorkspaceContextValue {
  workspace: WorkspaceSettings;
  isUpdating: boolean;
  setPlan: (plan: PlanTier) => Promise<void>;
  setUdyamRegistered: (registered: boolean) => Promise<void>;
  setCashBalance: (balance: number) => Promise<void>;
  setUdyamNumber: (udyamNumber: string) => Promise<void>;
  refreshWorkspace: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue>({
  workspace: DEFAULT_WORKSPACE,
  isUpdating: false,
  setPlan: async () => {},
  setUdyamRegistered: async () => {},
  setCashBalance: async () => {},
  setUdyamNumber: async () => {},
  refreshWorkspace: async () => {},
});

export function useWorkspace(): WorkspaceContextValue {
  return useContext(WorkspaceContext);
}

function readStoredWorkspace(): Partial<WorkspaceSettings> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<WorkspaceSettings>;
  } catch {
    return null;
  }
}

function persistWorkspaceLocally(next: WorkspaceSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(WORKSPACE_EVENT, { detail: next }));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [workspace, setWorkspace] = useState<WorkspaceSettings>(DEFAULT_WORKSPACE);
  const [isUpdating, setIsUpdating] = useState(false);

  const refreshWorkspace = useCallback(async () => {
    const stored = readStoredWorkspace();
    const client = getSupabase();

    if (!client) {
      if (stored) {
        setWorkspace((prev) => ({ ...prev, ...stored }));
      }
      return;
    }

    const { data, error } = await client
      .from('workspace_settings')
      .select('*')
      .limit(1)
      .maybeSingle();

    if (!error && data) {
      const normalized: WorkspaceSettings = {
        id: data.id,
        business_name: data.business_name,
        plan: data.plan === 'free' ? 'free' : 'pro',
        udyam_registered: Boolean(data.udyam_registered),
        udyam_number: data.udyam_number ?? null,
        current_cash_balance: Number(data.current_cash_balance ?? 60000),
        rbi_bank_rate: Number(data.rbi_bank_rate ?? 6.25),
      };
      setWorkspace(normalized);
      persistWorkspaceLocally(normalized);
    } else if (stored) {
      setWorkspace((prev) => ({ ...prev, ...stored }));
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      await Promise.resolve();
      if (active) {
        await refreshWorkspace();
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [refreshWorkspace]);

  const updateWorkspace = useCallback(
    async (
      patch: Partial<
        Pick<
          WorkspaceSettings,
          'plan' | 'udyam_registered' | 'current_cash_balance' | 'udyam_number'
        >
      >
    ) => {
      setIsUpdating(true);
      let nextState: WorkspaceSettings = { ...workspace, ...patch };
      setWorkspace(nextState);
      persistWorkspaceLocally(nextState);

      try {
        const client = getSupabase();
        if (client) {
          const { data, error } = await client
            .from('workspace_settings')
            .update(patch)
            .eq('id', workspace.id)
            .select('*')
            .maybeSingle();

          if (!error && data) {
            nextState = {
              id: data.id,
              business_name: data.business_name,
              plan: data.plan === 'free' ? 'free' : 'pro',
              udyam_registered: Boolean(data.udyam_registered),
              udyam_number: data.udyam_number ?? null,
              current_cash_balance: Number(data.current_cash_balance ?? 60000),
              rbi_bank_rate: Number(data.rbi_bank_rate ?? 6.25),
            };
            setWorkspace(nextState);
            persistWorkspaceLocally(nextState);
          }
        }
        router.refresh();
      } finally {
        setIsUpdating(false);
      }
    },
    [router, workspace]
  );

  const setPlan = useCallback(
    async (plan: PlanTier) => {
      if (plan === workspace.plan) return;
      await updateWorkspace({ plan });
    },
    [updateWorkspace, workspace.plan]
  );

  const setUdyamRegistered = useCallback(
    async (udyam_registered: boolean) => {
      if (udyam_registered === workspace.udyam_registered) return;
      await updateWorkspace({ udyam_registered });
    },
    [updateWorkspace, workspace.udyam_registered]
  );

  const setCashBalance = useCallback(
    async (current_cash_balance: number) => {
      const sanitized = Math.max(0, Math.round(current_cash_balance));
      await updateWorkspace({ current_cash_balance: sanitized });
    },
    [updateWorkspace]
  );

  const setUdyamNumber = useCallback(
    async (udyam_number: string) => {
      await updateWorkspace({ udyam_number: udyam_number.trim() || null });
    },
    [updateWorkspace]
  );

  return (
    <WorkspaceContext.Provider
      value={{
        workspace,
        isUpdating,
        setPlan,
        setUdyamRegistered,
        setCashBalance,
        setUdyamNumber,
        refreshWorkspace,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function PlanSwitcher({ compact = false }: { compact?: boolean }) {
  const { workspace, isUpdating, setPlan, setUdyamRegistered } = useWorkspace();
  const isPro = workspace.plan === 'pro';
  const isUdyam = workspace.udyam_registered;

  return (
    <div
      className={`flex ${compact ? 'flex-col gap-2' : 'flex-wrap items-center gap-2'}`}
      aria-label="Workspace demo controls"
    >
      {/* Plan Switcher: Sliding Thumb Starter Free | Pro */}
      <div
        role="group"
        aria-label="Subscription tier toggle"
        className="relative grid grid-cols-2 items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs"
      >
        <span
          aria-hidden="true"
          className={`segmented-thumb pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-lg shadow-sm ${
            isPro
              ? 'translate-x-full bg-indigo-600'
              : 'translate-x-0 bg-white ring-1 ring-slate-200/80'
          }`}
        />
        <button
          type="button"
          disabled={isUpdating}
          aria-pressed={!isPro}
          onClick={() => void setPlan('free')}
          className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium cursor-pointer ${
            !isPro ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span>Starter</span>
        </button>
        <button
          type="button"
          disabled={isUpdating}
          aria-pressed={isPro}
          onClick={() => void setPlan('pro')}
          className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold cursor-pointer ${
            isPro ? 'text-white' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Crown className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Pro</span>
        </button>
      </div>

      {/* Udyam Status Switcher: Sliding Thumb Udyam | Unreg */}
      <div
        role="group"
        aria-label="Udyam registration toggle"
        className="relative grid grid-cols-2 items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs"
      >
        <span
          aria-hidden="true"
          className={`segmented-thumb pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-lg shadow-sm ${
            isUdyam
              ? 'translate-x-0 bg-emerald-600'
              : 'translate-x-full bg-amber-600'
          }`}
        />
        <button
          type="button"
          disabled={isUpdating}
          aria-pressed={isUdyam}
          onClick={() => void setUdyamRegistered(true)}
          className={`relative z-10 inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 font-semibold cursor-pointer ${
            isUdyam ? 'text-white' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">Udyam</span>
        </button>
        <button
          type="button"
          disabled={isUpdating}
          aria-pressed={!isUdyam}
          onClick={() => void setUdyamRegistered(false)}
          className={`relative z-10 inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 font-medium cursor-pointer ${
            !isUdyam ? 'text-white' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">Unreg.</span>
        </button>
      </div>
    </div>
  );
}

export default PlanSwitcher;
