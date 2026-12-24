import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "@/lib/auth";
import LoginScreen from "./login";

export default function Index() {
  const { session, loading, onboarded } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: "#0f0f0f", justifyContent: "center" }}>
        <ActivityIndicator size="large" color="#22c55e" />
      </View>
    );
  }
  // Shown in place, not by redirect: when logging out drops people here, a
  // redirect in the same instant is lost and leaves a blank screen.
  if (!session) return <LoginScreen />;
  return <Redirect href={onboarded ? "/home" : "/profile-builder"} />;
}
