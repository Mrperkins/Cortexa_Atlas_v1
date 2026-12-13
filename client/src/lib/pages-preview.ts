import type { RuntimeInfo } from "@shared/runtime";

/** Pages has no API server. Keep preview actions local and report unavailable
 * evidence rather than inventing successful reads or writes. */
export function installPagesPreview() {
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.href);
    const isApi = /\/(?:api)(?:\/|$)/.test(url.pathname);
    if (!isApi) return originalFetch(input, init);
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const runtime: RuntimeInfo = {
      dataEnvironment: "development",
      demoDataEnabled: false,
      bannerRequired: true,
      bannerLabel: "INTERFACE PREVIEW — Server features unavailable. Do not enter patient information.",
    };
    const runtimeRead = method === "GET" && url.pathname === "/api/runtime-info";
    return new Response(JSON.stringify(runtimeRead ? runtime : {
      error: "pages_preview_backend_unavailable",
      message: "This interface preview has no backend. Data, AI, uploads and saved changes require the Atlas server.",
    }), {
      status: runtimeRead ? 200 : 503,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  };
}
