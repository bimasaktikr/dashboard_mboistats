import { createClient, SupabaseClient } from '@supabase/supabase-js';

const DEFAULT_URL = 'https://scjjsselrcynomyhdvyn.supabase.co';
const DEFAULT_KEY = 'sb_publishable_quE-cS4udgmoxFczxJOW9g_FaybcQjW';

// Get credentials from localStorage, Environment variables, or defaults
export const getSupabaseCredentials = () => {
  const localUrl = localStorage.getItem('MBOISTATS_SB_URL') || '';
  const localKey = localStorage.getItem('MBOISTATS_SB_KEY') || '';
  
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string) || '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || '';
  
  const finalUrl = localUrl || envUrl || DEFAULT_URL;
  const finalKey = localKey || envKey || DEFAULT_KEY;
  
  return {
    url: finalUrl,
    key: finalKey,
    isConfigured: !!(finalUrl && finalKey)
  };
};

export const saveSupabaseCredentials = (url: string, key: string) => {
  localStorage.setItem('MBOISTATS_SB_URL', url);
  localStorage.setItem('MBOISTATS_SB_KEY', key);
  clientInstance = null; // Reset instance so it re-initializes with new credentials
};

export const clearSupabaseCredentials = () => {
  localStorage.removeItem('MBOISTATS_SB_URL');
  localStorage.removeItem('MBOISTATS_SB_KEY');
  clientInstance = null;
};

let clientInstance: SupabaseClient | null = null;
let cachedUrl = '';
let cachedKey = '';

export const initSupabaseClient = (): SupabaseClient | null => {
  const { url, key, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) return null;
  
  if (clientInstance && cachedUrl === url && cachedKey === key) {
    return clientInstance;
  }
  
  try {
    clientInstance = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      }
    });
    cachedUrl = url;
    cachedKey = key;
    return clientInstance;
  } catch (error) {
    console.error('Failed to initialize Supabase client:', error);
    return null;
  }
};
