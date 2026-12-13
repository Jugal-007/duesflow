'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import { BadgeCheck, Crown, ShieldAlert, Sparkles } from 'lucide-react';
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

export function PlanSwitcher() {
  const { workspace, isUpdating, setPlan, setUdyamRegistered } = useWorkspace();

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      aria-label="Workspace demo controls"
    >
      {/* Plan Switcher: Free | Pro */}
      <div
        role="group"
        aria-label="Subscription tier toggle"
        className="inline-flex items-center rounded-lg border border-slate-700/80 bg-slate-900/90 p-0.5 text-xs"
      >
        <button
          type="button"
          disabled={isUpdating}
          aria-pressed={workspace.plan === 'free'}
          onClick={() => void setPlan('free')}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
            workspace.plan === 'free'
              ? 'bg-slate-700 text-slate-100 shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Free</span>
        </button>
        <button
          type="button"
          disabled={isUpdating}
          aria-pressed={workspace.plan === 'pro'}
          onClick={() => void setPlan('pro')}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
            workspace.plan === 'pro'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Crown className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Pro</span>
        </button>
      </div>

      {/* Udyam Status Switcher: Udyam Verified | Unregistered */}
      <div
        role="group"
        aria-label="Udyam registration toggle"
        className="inline-flex items-center rounded-lg border border-slate-700/80 bg-slate-900/90 p-0.5 text-xs"
      >
        <button
          type="button"
          disabled={isUpdating}
          aria-pressed={workspace.udyam_registered}
          onClick={() => void setUdyamRegistered(true)}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
            workspace.udyam_registered
              ? 'bg-emerald-600/90 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Udyam Verified</span>
        </button>
        <button
          type="button"
          disabled={isUpdating}
          aria-pressed={!workspace.udyam_registered}
          onClick={() => void setUdyamRegistered(false)}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
            !workspace.udyam_registered
              ? 'bg-amber-600/90 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Unregistered</span>
        </button>
      </div>

      <span className="hidden xl:inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900/60 px-2 py-1 font-mono text-[11px] text-slate-400">
        <Sparkles className="h-3 w-3 text-indigo-400" aria-hidden="true" />
        {workspace.business_name}
      </span>
    </div>
  );
}

export default PlanSwitcher;
