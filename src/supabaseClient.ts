import { createClient } from '@supabase/supabase-js';

// Get credentials from localStorage or Environment variables
export const getSupabaseCredentials = () => {
  const localUrl = localStorage.getItem('MBOISTATS_SB_URL') || '';
  const localKey = localStorage.getItem('MBOISTATS_SB_KEY') || '';
  
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string) || '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || '';
  
  return {
    url: localUrl || envUrl,
    key: localKey || envKey,
    isConfigured: !!(localUrl || envUrl) && !!(localKey || envKey)
  };
};

export const saveSupabaseCredentials = (url: string, key: string) => {
  localStorage.setItem('MBOISTATS_SB_URL', url);
  localStorage.setItem('MBOISTATS_SB_KEY', key);
};

export const clearSupabaseCredentials = () => {
  localStorage.removeItem('MBOISTATS_SB_URL');
  localStorage.removeItem('MBOISTATS_SB_KEY');
};

export const initSupabaseClient = () => {
  const { url, key, isConfigured } = getSupabaseCredentials();
  if (!isConfigured) return null;
  
  try {
    return createClient(url, key);
  } catch (error) {
    console.error('Failed to initialize Supabase client:', error);
    return null;
  }
};
