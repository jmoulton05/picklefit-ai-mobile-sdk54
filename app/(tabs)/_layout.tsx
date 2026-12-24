import { Ionicons } from "@expo/vector-icons";
import AntDesign from '@expo/vector-icons/AntDesign';
import Foundation from '@expo/vector-icons/Foundation';
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function TabLayout() {
  // Keeps the labels clear of the home indicator and Android's navigation bar.
  const bottom = Math.max(useSafeAreaInsets().bottom, 12);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: "#1a1a1a",
          borderTopColor: "#22c55e",
          borderTopWidth: 1,
          height: 62 + bottom,
          paddingBottom: bottom,
        },
        tabBarActiveTintColor: "#22c55e",
        tabBarInactiveTintColor: "#777",
      }}
    >
      <Tabs.Screen
        name="home"
        options={{ title: "Home", 
          tabBarIcon : ({ color, size }) => (
            <Ionicons name="home" size={size} color={color as string} />
          )
        }}
      />

      <Tabs.Screen
        name="plan"
        options={{ title: "Plan", 
          tabBarIcon : ({ color, size }) => (
            <Foundation name="clipboard-notes" size={size} color={color as string} />
          )
        }}
      />

      <Tabs.Screen
        name="progress"
        options={{ title: "Progress",
          tabBarIcon : ({ color, size }) => (
            <AntDesign name="area-chart" size={size} color={color as string} />
          )
         }}
      />

      <Tabs.Screen
        name="more"
        options={{ title: "More",
          tabBarIcon : ({ color, size }) => (
            <Ionicons name="menu" size={size} color={color as string} />
          )
         }}
      />
    </Tabs>
  );
}
