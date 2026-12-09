import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.ayamcrispy.kasir",
  appName: "Kasir Ayam",
  webDir: "dist",
  server: { androidScheme: "https" },
  android: { backgroundColor: "#F6F5F3" },
};
export default config;
