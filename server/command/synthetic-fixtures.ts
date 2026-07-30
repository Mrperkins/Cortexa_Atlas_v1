import type {
  ConnectorBatch,
  ConnectorClinicalEvent,
  ConnectorManifest,
} from "../../shared/continuous-workflow.ts";

export const SYNTHETIC_REGION_ID = "SYN-REGION-DFW";
export const SYNTHETIC_BASELINE_ID = "SYN-BASELINE-GI-DFW";

export const SYNTHETIC_CONNECTORS = [
  {
    instanceId: "SYN-CONNECTOR-EMS",
    connectorKey: "atlas.synthetic.ems",
    displayName: "Synthetic EMS event feed",
  },
  {
    instanceId: "SYN-CONNECTOR-ED",
    connectorKey: "atlas.synthetic.ed",
    displayName: "Synthetic emergency department feed",
  },
  {
    instanceId: "SYN-CONNECTOR-LAB",
    connectorKey: "atlas.synthetic.lab",
    displayName: "Synthetic laboratory and urgent-care feed",
  },
] as const;

export const SYNTHETIC_FACILITIES = [
  {
    id: "SYN-FACILITY-NORTH",
    connectorInstanceId: "SYN-CONNECTOR-EMS",
    name: "Synthetic North Medical Center",
    type: "hospital",
    latitude: 33.080,
    longitude: -96.830,
  },
  {
    id: "SYN-FACILITY-CENTRAL",
    connectorInstanceId: "SYN-CONNECTOR-ED",
    name: "Synthetic Central Emergency Department",
    type: "emergency_department",
    latitude: 32.790,
    longitude: -96.800,
  },
  {
    id: "SYN-FACILITY-WEST",
    connectorInstanceId: "SYN-CONNECTOR-EMS",
    name: "Synthetic West Community Hospital",
    type: "hospital",
    latitude: 32.750,
    longitude: -97.330,
  },
  {
    id: "SYN-FACILITY-EAST",
    connectorInstanceId: "SYN-CONNECTOR-ED",
    name: "Synthetic East Urgent Care",
    type: "clinic",
    latitude: 32.810,
    longitude: -96.620,
  },
  {
    id: "SYN-FACILITY-SOUTH",
    connectorInstanceId: "SYN-CONNECTOR-LAB",
    name: "Synthetic South Clinical Network",
    type: "laboratory",
    latitude: 32.590,
    longitude: -96.850,
  },
] as const;

export function syntheticConnectorManifest(
  connector: (typeof SYNTHETIC_CONNECTORS)[number],
): ConnectorManifest {
  return {
    manifestVersion: "1.0",
    connectorKey: connector.connectorKey,
    displayName: connector.displayName,
    connectorVersion: "1.0.0-synthetic",
    syntheticTestAdapter: true,
    capabilities: ["facility", "patient", "encounter", "observation"],
    authenticationType: "synthetic_service_identity",
    incrementalSync: true,
    versionNegotiation: {
      minimumAtlasContract: "1.0",
      maximumAtlasContract: "1.0",
    },
    permittedUses: ["synthetic_validation", "development_testing"],
    license: {
      identifier: "ATLAS-SYNTHETIC-FIXTURE-1.0",
      syntheticOnly: true,
    },
  };
}

function at(anchor: Date, minutesBefore: number): string {
  return new Date(anchor.getTime() - minutesBefore * 60_000).toISOString();
}

function fixtureEventsForConnector(
  connectorInstanceId: string,
  anchor: Date,
): ConnectorClinicalEvent[] {
  const events: ConnectorClinicalEvent[] = [];
  for (const facility of SYNTHETIC_FACILITIES.filter(
    value => value.connectorInstanceId === connectorInstanceId,
  )) {
    const occurredAt = at(anchor, 36 * 60);
    events.push({
      kind: "facility",
      sourceEventId: `facility:${facility.id}:v1`,
      resourceId: facility.id,
      occurredAt,
      recordedAt: at(anchor, 36 * 60 - 5),
      facilityId: facility.id,
      payload: {
        displayName: facility.name,
        facilityType: facility.type,
        status: "active",
        locationId: `SYN-LOCATION-${facility.id.replace("SYN-FACILITY-", "")}`,
        countryCode: "US",
        regionId: SYNTHETIC_REGION_ID,
        latitude: facility.latitude,
        longitude: facility.longitude,
        locationSource: "Atlas synthetic multi-facility scenario v1",
        geographicPrecision: "facility",
        capabilities: ["emergency_evaluation", "syndromic_reporting"],
      },
    });
  }

  for (let index = 0; index < 42; index += 1) {
    const facility = SYNTHETIC_FACILITIES[index % SYNTHETIC_FACILITIES.length];
    if (facility.connectorInstanceId !== connectorInstanceId) continue;
    const ordinal = String(index + 1).padStart(3, "0");
    const patientId = `SYN-PAT-GI-${ordinal}`;
    const encounterId = `SYN-ENC-GI-${ordinal}`;
    const observationId = `SYN-OBS-GI-${ordinal}`;
    const minutesBefore = 30 + index * 47;
    const occurredAt = at(anchor, minutesBefore);
    const recordedAt = at(anchor, Math.max(0, minutesBefore - 6));
    const phenotypeConceptId =
      index < 30
        ? "atlas:phenotype:high-volume-diarrhea"
        : index < 37
          ? "atlas:phenotype:vomiting"
          : "atlas:phenotype:acute-abdominal-pain";
    const originalText =
      index < 30
        ? "Synthetic report: sudden-onset high-volume diarrhea"
        : index < 37
          ? "Synthetic report: acute vomiting"
          : "Synthetic report: acute abdominal pain";
    events.push(
      {
        kind: "patient",
        sourceEventId: `patient:${patientId}:v1`,
        resourceId: patientId,
        occurredAt,
        recordedAt,
        facilityId: facility.id,
        payload: {
          pseudonym: `SYN-PSEUDONYM-GI-${ordinal}`,
          demographics: {
            ageBand:
              index % 5 === 0 ? "adult_65_79" : "adult_40_64",
            biologicalSex: index % 2 === 0 ? "female" : "male",
          },
          linkageState: "tenant_local",
        },
      },
      {
        kind: "encounter",
        sourceEventId: `encounter:${encounterId}:v1`,
        resourceId: encounterId,
        occurredAt,
        recordedAt,
        facilityId: facility.id,
        payload: {
          patientId,
          encounterType: "acute_gastrointestinal_presentation",
          encounterClass:
            connectorInstanceId === "SYN-CONNECTOR-EMS" ? "ems" : "ed",
          status: "finished",
          serviceLine: "emergency_care",
          startedAt: occurredAt,
          endedAt: new Date(
            Date.parse(occurredAt) + 90 * 60_000,
          ).toISOString(),
        },
      },
      {
        kind: "observation",
        sourceEventId: `observation:${observationId}:v1`,
        resourceId: observationId,
        occurredAt,
        recordedAt,
        facilityId: facility.id,
        payload: {
          patientId,
          encounterId,
          phenotypeConceptId,
          originalText,
          canonicalValue: { present: true },
          method: "synthetic_structured_triage",
          status: "final",
          observedAt: occurredAt,
          dataQuality: "complete",
        },
      },
    );
  }
  return events;
}

export function buildSyntheticMultiFacilityBatches(
  anchor = new Date(),
): ConnectorBatch[] {
  return SYNTHETIC_CONNECTORS.map((connector, index) => ({
    contractVersion: "1.0",
    batchId: `SYN-BATCH-GI-${index + 1}`,
    connectorInstanceId: connector.instanceId,
    cursor: `synthetic-gi-v1-${index + 1}`,
    generatedAt: anchor.toISOString(),
    events: fixtureEventsForConnector(connector.instanceId, anchor),
  }));
}
