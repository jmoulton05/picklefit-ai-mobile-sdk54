import { Image, type ImageStyle } from "expo-image";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View, type StyleProp } from "react-native";

import { supabase, supabaseUrl } from "@/lib/supabase";

// Loads an exercise GIF through the get-exercise-gif Edge Function, which holds
// the RapidAPI key and only accepts signed-in users.
export function ExerciseGif({
  exerciseId,
  style,
}: {
  exerciseId: string;
  style?: StyleProp<ImageStyle>;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        if (data.session) setToken(data.session.access_token);
        else setFailed(true);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (failed) return <Text style={styles.message}>Demo unavailable right now.</Text>;
  if (!token) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color="#22c55e" />
      </View>
    );
  }

  return (
    <Image
      source={{
        uri: `${supabaseUrl}/functions/v1/get-exercise-gif?exerciseId=${encodeURIComponent(exerciseId)}`,
        headers: { Authorization: `Bearer ${token}` },
      }}
      style={style}
      contentFit="contain"
      onError={() => setFailed(true)}
    />
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: 40 },
  message: { color: "#777", fontSize: 14, textAlign: "center", paddingVertical: 40 },
});
