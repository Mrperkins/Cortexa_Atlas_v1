import { useQuery } from "@tanstack/react-query";
import type { RuntimeInfo } from "@shared/runtime";
import { G } from "@/lib/constants";

async function fetchRuntimeInfo(): Promise<RuntimeInfo> {
  const response = await fetch("/api/runtime-info", { credentials: "include" });
  if (!response.ok) throw new Error("Runtime environment unavailable");
  return response.json();
}

export function DataEnvironmentBanner() {
  const { data } = useQuery<RuntimeInfo>({
    queryKey: ["/api/runtime-info"],
    queryFn: fetchRuntimeInfo,
    staleTime: Number.POSITIVE_INFINITY,
    retry: 1,
  });

  if (data && (!data.bannerRequired || !data.bannerLabel)) return null;

  const synthetic = data?.dataEnvironment === "demo" || data?.dataEnvironment === "synthetic_validation";
  const label = data?.bannerLabel ?? "ENVIRONMENT UNVERIFIED — NOT FOR CLINICAL USE";
  return (
    <div
      role="status"
      data-testid="data-environment-banner"
      style={{
        position: "sticky",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        minHeight: 24,
        padding: "5px 12px",
        background: synthetic ? "#8A341F" : G.navy,
        borderBottom: `2px solid ${synthetic ? "#F59E0B" : G.teal}`,
        color: "#fff",
        fontFamily: G.mono,
        fontSize: 9,
        fontWeight: 800,
        letterSpacing: "0.12em",
        textAlign: "center",
        pointerEvents: "none",
        boxSizing: "border-box",
      }}
    >
      {label}
    </div>
  );
}
