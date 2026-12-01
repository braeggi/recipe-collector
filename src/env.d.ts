/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    supabase: import('./lib/supabase/server').AppSupabaseClient;
    user: import('@supabase/supabase-js').User | null;
  }
}
