import { Alert, Linking } from "react-native";

// Opens a web page or email draft, and says so if the phone can't.
export async function openLink(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(
      "Couldn't open that",
      url.startsWith("mailto:") ? `Please email us at ${url.slice(7).split("?")[0]}.` : "Please try again in a moment."
    );
  }
}
