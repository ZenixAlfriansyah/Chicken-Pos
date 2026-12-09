import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import App from "./App";
import { ToastProvider } from "./components/ui";
import { popBack } from "./lib/back";
import "./index.css";

const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 10_000, retry: 1, refetchOnWindowFocus: true } },
});

if (Capacitor.isNativePlatform()) {
  CapApp.addListener("backButton", () => { if (!popBack()) CapApp.minimizeApp(); });
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <ToastProvider><App /></ToastProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
