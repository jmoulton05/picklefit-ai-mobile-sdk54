import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";
import "react-native-url-polyfill/auto";

export const supabaseUrl = "https://uhovbwzkebvcywoffbam.supabase.co";
const supabaseAnonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVob3Zid3prZWJ2Y3l3b2ZmYmFtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkzMTg2NTgsImV4cCI6MjA5NDg5NDY1OH0.8QgYo5kwd03PmceYcegh8GMZPoKI1-jwqbV8Qn4YjfY";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // Keeps people logged in between app launches. On web, supabase-js uses the
    // browser's own storage (AsyncStorage would fail during static rendering).
    ...(Platform.OS === "web" ? {} : { storage: AsyncStorage }),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Only refresh the login token while the app is on screen.
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
