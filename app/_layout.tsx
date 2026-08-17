import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { DeviceEventEmitter } from "react-native";

export default function RootLayout() {
  const router = useRouter();

  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(
      "SESSION_EXPIRED",
      () => {
        router.replace("/login");
      }
    );

    return () => {
      subscription.remove();
    };
  }, [router]);

  return <Stack screenOptions={{ headerShown: false }} />;
}