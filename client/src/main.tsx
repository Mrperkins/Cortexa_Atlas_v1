import { createRoot } from "react-dom/client";
import App from "./App";
import { Router } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { installPagesPreview } from "./lib/pages-preview";
import {DeviceOfflineNotice} from "./components/device-offline-notice";
import "./index.css";

const pagesPreview = import.meta.env.MODE === "pages";
if (pagesPreview) installPagesPreview();

if (!pagesPreview && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"}).catch(() => {});
  });
}

createRoot(document.getElementById("root")!).render(<Router hook={pagesPreview ? useHashLocation : undefined}><DeviceOfflineNotice/><App/></Router>);
