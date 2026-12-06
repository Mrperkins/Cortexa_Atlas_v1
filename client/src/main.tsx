import { createRoot } from "react-dom/client";
import App from "./App";
import {DeviceOfflineNotice} from "./components/device-offline-notice";
import "./index.css";

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"}).catch(() => {});
  });
}

createRoot(document.getElementById("root")!).render(<><DeviceOfflineNotice/><App/></>);
