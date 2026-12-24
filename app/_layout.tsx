import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider, useAuth } from "@/lib/auth";

function RootStack() {
  const { session, loading } = useAuth();
  const loggedIn = !loading && !!session;
  const loggedOut = !loading && !session;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#0f0f0f" } }}>
      {/* First, so it is where people land when the screen they're on is locked. */}
      <Stack.Screen name="index" />

      <Stack.Protected guard={loggedOut}>
        <Stack.Screen name="login" />
        <Stack.Screen name="create-account" />
      </Stack.Protected>

      <Stack.Protected guard={loggedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="profile-builder" />
        <Stack.Screen name="pickleball-experience" />
        <Stack.Screen name="goals" />
        <Stack.Screen name="injuries-equipment" />
        {/* Swiping back would silently throw away the workout. */}
        <Stack.Screen name="WorkoutActiveScreen" options={{ gestureEnabled: false }} />
        <Stack.Screen name="profile" />
        <Stack.Screen name="achievements" />
        <Stack.Screen name="libraries" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="change-password" />
        <Stack.Screen name="delete-account" />
        <Stack.Screen name="resources" />
        <Stack.Screen name="help" />
      </Stack.Protected>

      {/* Not part of this release: no one can open these. */}
      <Stack.Protected guard={false}>
        <Stack.Screen name="community" />
        <Stack.Screen name="planScreen" />
        <Stack.Screen name="verify-email" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <RootStack />
    </AuthProvider>
  );
}
