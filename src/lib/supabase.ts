import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { WorkspaceSettings } from '@/types/database';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  '';

export function isSupabaseConfigured(): boolean {
  return (
    Boolean(supabaseUrl) &&
    Boolean(supabaseAnonKey) &&
    !supabaseUrl.includes('your-project.supabase.co') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
  );
}

let cachedClient: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
      },
    });
  }
  return cachedClient;
}

export const supabase: SupabaseClient | null = getSupabase();

export const DEFAULT_WORKSPACE: WorkspaceSettings = {
  id: '00000000-0000-0000-0000-000000000001',
  business_name: 'Baroda Furniture Works',
  plan: 'pro',
  udyam_registered: true,
  udyam_number: 'UDYAM-GJ-24-0018492',
  current_cash_balance: 60000,
  rbi_bank_rate: 6.25,
};
