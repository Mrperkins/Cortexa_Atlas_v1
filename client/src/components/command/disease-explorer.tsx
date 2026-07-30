import { type FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { G } from "@/lib/constants";
import { apiRequest } from "@/lib/queryClient";

export type ExplorerSelection =
  | {
      mode: "symptom_activity";
      id: string;
      label: string;
      children: string[];
    }
  | {
      mode: "disease_burden";
      id: string;
      label: string;
      children?: undefined;
    };

const GI_PHENOTYPES = [
  "atlas:phenotype:high-volume-diarrhea",
  "atlas:phenotype:vomiting",
  "atlas:phenotype:acute-abdominal-pain",
];

export const EXPLORER_SELECTIONS: ExplorerSelection[] = [
  {
    mode: "symptom_activity",
    id: "atlas:phenotype:gastrointestinal",
    label: "Acute gastrointestinal syndrome",
    children: GI_PHENOTYPES,
  },
  {
    mode: "disease_burden",
    id: "atlas:disease:ischemic-stroke",
    label: "Ischemic stroke",
  },
  {
    mode: "disease_burden",
    id: "atlas:disease:heart-failure",
    label: "Heart failure",
  },
  {
    mode: "disease_burden",
    id: "atlas:disease:multiple-sclerosis",
    label: "Multiple sclerosis",
  },
  {
    mode: "disease_burden",
    id: "atlas:disease:alzheimer-disease",
    label: "Alzheimer disease",
  },
];

export function DiseaseExplorer({
  selection,
  onChange,
}: {
  selection: ExplorerSelection;
  onChange: (selection: ExplorerSelection) => void;
}) {
  const [query, setQuery] = useState(selection.label);
  const resolver = useMutation<{
    candidates: Array<{
      concept: {
        id: string;
        preferredName: string;
        kind: "disease" | "phenotype";
        parentId?: string;
      };
      matchedTerm: string;
      matchType: string;
    }>;
    requiresDisambiguation: boolean;
    ambiguityReason: string | null;
  }, Error, string>({
    mutationFn: async value => {
      const response = await apiRequest("POST", "/api/v1/explorer/resolve", {
        query: value,
        limit: 8,
      });
      return response.json();
    },
  });
  const selectResolved = (
    candidate: {
      concept: {
        id: string;
        preferredName: string;
        kind: "disease" | "phenotype";
      };
    },
  ) => {
    const { concept } = candidate;
    const next: ExplorerSelection =
      concept.kind === "disease"
        ? {
            mode: "disease_burden",
            id: concept.id,
            label: concept.preferredName,
          }
        : {
            mode: "symptom_activity",
            id: concept.id,
            label: concept.preferredName,
            children:
              concept.id === "atlas:phenotype:gastrointestinal"
                ? GI_PHENOTYPES
                : [concept.id],
          };
    setQuery(concept.preferredName);
    resolver.reset();
    onChange(next);
  };
  return (
    <div
      style={{
        padding: 14,
        borderRadius: 12,
        border: "1px solid rgba(255,255,255,.08)",
        background: "#0b1a2b",
      }}
    >
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (query.trim().length > 0) resolver.mutate(query.trim());
        }}
        style={{
          display: "flex",
          minHeight: 42,
          alignItems: "center",
          gap: 9,
          border: "1px solid rgba(255,255,255,.1)",
          borderRadius: 9,
          background: "#071322",
          padding: "0 11px",
        }}
      >
        <Search size={15} color="#7f94a8" aria-hidden="true" />
        <label className="sr-only" htmlFor="atlas-command-concept-search">
          Search diseases and symptoms
        </label>
        <input
          id="atlas-command-concept-search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          aria-label="Active disease and symptom query"
          placeholder="Disease, abbreviation, synonym, symptom, or Atlas concept"
          style={{
            width: "100%",
            border: 0,
            outline: 0,
            background: "transparent",
            color: "#e8f0f6",
            fontSize: 12,
          }}
        />
        <button
          type="submit"
          disabled={query.trim().length === 0 || resolver.isPending}
          style={{
            minHeight: 30,
            borderRadius: 7,
            border: `1px solid ${G.teal}66`,
            background: `${G.teal}22`,
            color: "#cafff7",
            padding: "0 9px",
            fontSize: 9,
            cursor: resolver.isPending ? "wait" : "pointer",
          }}
        >
          {resolver.isPending ? "Resolving…" : "Resolve"}
        </button>
      </form>
      {resolver.data && (
        <div
          style={{
            marginTop: 8,
            borderRadius: 9,
            border: "1px solid rgba(255,255,255,.08)",
            background: "#071322",
            overflow: "hidden",
          }}
        >
          {resolver.data.requiresDisambiguation && (
            <div
              style={{
                padding: "8px 10px",
                color: "#e2bd7e",
                fontSize: 9,
                borderBottom: "1px solid rgba(255,255,255,.06)",
              }}
            >
              {resolver.data.ambiguityReason ??
                "Multiple normalized concepts match. Choose explicitly."}
            </div>
          )}
          {resolver.data.candidates.length === 0 ? (
            <div style={{ padding: 10, color: "#8297a9", fontSize: 9 }}>
              No normalized concept matched. The wording was not silently
              inferred.
            </div>
          ) : (
            resolver.data.candidates.map(candidate => (
              <button
                key={candidate.concept.id}
                type="button"
                onClick={() => selectResolved(candidate)}
                style={{
                  width: "100%",
                  minHeight: 38,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 9,
                  border: 0,
                  borderBottom: "1px solid rgba(255,255,255,.05)",
                  background: "transparent",
                  color: "#dce7ee",
                  padding: "7px 10px",
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                <span style={{ fontSize: 10 }}>
                  {candidate.concept.preferredName}
                </span>
                <span
                  style={{
                    color: "#6f879b",
                    fontFamily: G.mono,
                    fontSize: 7,
                  }}
                >
                  {candidate.concept.kind.toUpperCase()} ·{" "}
                  {candidate.matchType.replaceAll("_", " ").toUpperCase()}
                </span>
              </button>
            ))
          )}
        </div>
      )}
      {resolver.isError && (
        <div role="alert" style={{ marginTop: 7, color: "#dfa575", fontSize: 9 }}>
          Concept resolution is unavailable for this role or environment.
        </div>
      )}
      <div
        style={{
          marginTop: 10,
          display: "flex",
          gap: 7,
          flexWrap: "wrap",
        }}
      >
        {EXPLORER_SELECTIONS.map(option => {
          const selected = option.id === selection.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setQuery(option.label);
                resolver.reset();
                onChange(option);
              }}
              style={{
                minHeight: 34,
                padding: "0 10px",
                borderRadius: 7,
                border: selected
                  ? `1px solid ${G.teal}`
                  : "1px solid rgba(255,255,255,.09)",
                background: selected ? `${G.teal}26` : "transparent",
                color: selected ? "#d8fff7" : "#9db0c2",
                cursor: "pointer",
                fontSize: 10,
              }}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <div style={{ marginTop: 10, color: "#71879c", fontFamily: G.mono, fontSize: 8, lineHeight: 1.55 }}>
        {selection.mode === "symptom_activity"
          ? "SYMPTOM ACTIVITY · LAST 7 DAYS · AUTHORIZED AGGREGATES"
          : "PROBABLE OR CONFIRMED · LAST 30 DAYS · AUTHORIZED AGGREGATES"}
      </div>
    </div>
  );
}
