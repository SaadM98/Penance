import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

let client: SupabaseClient | undefined;

export function createClient(): SupabaseClient {
  if (client) return client;
  const { url, anonKey } = supabaseEnv();
  client = createBrowserClient(url, anonKey);
  return client;
}
