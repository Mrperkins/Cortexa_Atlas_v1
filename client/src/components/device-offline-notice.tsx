import React, {useSyncExternalStore} from "react";
export function subscribeToDeviceNetworkChange(update:()=>void) {
  window.addEventListener("online",update);window.addEventListener("offline",update);
  return ()=>{window.removeEventListener("online",update);window.removeEventListener("offline",update);};
}
export function DeviceOfflineNoticeView({offline}:{offline:boolean}) {
  return offline?<div role="status" aria-live="polite" className="border-b border-amber-500/50 bg-amber-950 px-4 py-2 text-sm text-amber-100">Device is offline. Only public app files may be cached. Case data and live briefings require a connection.</div>:null;
}
export function DeviceOfflineNotice() {
  const offline=useSyncExternalStore(subscribeToDeviceNetworkChange,()=>navigator.onLine===false,()=>false);
  return <DeviceOfflineNoticeView offline={offline}/>;
}
