"use client";
import { createClient } from "@supabase/supabase-js";

// Browser-safe, publishable credentials only. Never put a service-role key here.
let client;

export function isConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY));
}

export function getSupabase() {
  if (!isConfigured()) return null;
  if (!client) {
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      { auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true } }
    );
  }
  return client;
}

// Turn database and network errors into plain language for customers.
export function friendlyError(error) {
  const msg = (error && (error.message || String(error))) || "Something went wrong";
  if (/Failed to fetch|NetworkError|ERR_NAME_NOT_RESOLVED/i.test(msg)) return "We could not reach the server. Check your internet connection and try again.";
  if (/row-level security|permission denied/i.test(msg)) return "You do not have permission to do that.";
  if (/duplicate key.*sku/i.test(msg)) return "That product code (SKU) is already used in this workspace.";
  if (/duplicate key/i.test(msg)) return "That record already exists.";
  if (/Invalid login credentials/i.test(msg)) return "Email or password is incorrect.";
  if (/Email not confirmed/i.test(msg)) return "Please confirm your email first. Check your inbox for the link.";
  return msg;
}
