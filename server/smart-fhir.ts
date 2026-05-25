import type { Express, Request, Response, NextFunction } from "express";
import crypto from "crypto";

declare module "express-session" {
  interface SessionData {
    smart?: {
      iss: string;
      fhirBase: string;
      authUrl: string;
      tokenUrl: string;
      state: string;
      accessToken?: string;
      patientId?: string;
    };
  }
}

const SMART_SCOPES = [
  "launch", "openid", "fhirUser",
  "patient/Patient.read",
  "patient/Condition.read",
  "patient/Observation.read",
  "patient/MedicationRequest.read",
  "patient/AllergyIntolerance.read",
  "patient/Encounter.read",
].join(" ");

async function fhirGet(url: string, headers: Record<string, string>): Promise<any> {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`FHIR ${res.status}: ${url}`);
  return res.json();
}

function bundleResources(settled: PromiseSettledResult<any>): any[] {
  if (settled.status !== "fulfilled") return [];
  return (settled.value?.entry ?? []).map((e: any) => e.resource).filter(Boolean);
}

function calcAge(birthDate: string): number {
  if (!birthDate) return 0;
  return Math.floor((Date.now() - new Date(birthDate).getTime()) / (365.25 * 24 * 3600 * 1000));
}

function ageRange(age: number): string {
  if (age <= 0) return "Unknown";
  const decade = Math.floor(age / 10) * 10;
  return `${decade}-${decade + 9}`;
}

export interface PatientContext {
  displayName: string;
  age: number;
  ageRange: string;
  sex: string;
  country: string;
  conditionNames: string[];
  medNames: string[];
  abnormalObs: string[];
  allergyNames: string[];
  symptoms: string[];
  narrative: string;
  patientId: string;
}

function buildPatientContext(
  patientResult: PromiseSettledResult<any>,
  conditionsResult: PromiseSettledResult<any>,
  observationsResult: PromiseSettledResult<any>,
  medicationsResult: PromiseSettledResult<any>,
  allergiesResult: PromiseSettledResult<any>,
): PatientContext {
  const patient = patientResult.status === "fulfilled" ? patientResult.value : {};

  const age = calcAge(patient?.birthDate ?? "");
  const gender = patient?.gender ?? "unknown";
  const sex = gender === "male" ? "M" : gender === "female" ? "F" : gender;

  const nameObj = (patient?.name ?? [])[0] ?? {};
  const displayName =
    nameObj.text ??
    [nameObj.given?.[0], nameObj.family].filter(Boolean).join(" ") ??
    "Unknown Patient";

  const country = patient?.address?.[0]?.country ?? "Unknown";

  const conditionResources = bundleResources(conditionsResult);
  const conditionNames = conditionResources
    .map((c: any) => c.code?.text ?? c.code?.coding?.[0]?.display ?? "")
    .filter(Boolean);

  const obsResources = bundleResources(observationsResult);
  const abnormalObs = obsResources
    .filter((o: any) => {
      const code = o.interpretation?.[0]?.coding?.[0]?.code ?? "";
      return ["H", "HH", "L", "LL", "A", "AA"].includes(code);
    })
    .map((o: any) => {
      const name = o.code?.text ?? o.code?.coding?.[0]?.display ?? "";
      const val = o.valueQuantity
        ? `${o.valueQuantity.value} ${o.valueQuantity.unit ?? ""}`.trim()
        : "";
      const interp = o.interpretation?.[0]?.coding?.[0]?.code ?? "";
      const arrow = interp.startsWith("H") ? "↑" : interp.startsWith("L") ? "↓" : "⚠";
      return `${name}${val ? `: ${val}` : ""} (${arrow}${interp})`;
    });

  const medResources = bundleResources(medicationsResult);
  const medNames = medResources
    .map((m: any) => m.medicationCodeableConcept?.text ?? m.medicationReference?.display ?? "")
    .filter(Boolean);

  const allergyResources = bundleResources(allergiesResult);
  const allergyNames = allergyResources
    .map((a: any) => a.code?.text ?? a.code?.coding?.[0]?.display ?? "")
    .filter(Boolean);

  const narrativeParts = [
    `Patient: ${age > 0 ? `${age}yo` : "age unknown"} ${sex}`,
    conditionNames.length ? `Active Problems: ${conditionNames.join(", ")}` : "",
    medNames.length ? `Current Medications: ${medNames.join(", ")}` : "",
    abnormalObs.length ? `Abnormal Labs/Vitals: ${abnormalObs.join(", ")}` : "",
    allergyNames.length ? `Allergies: ${allergyNames.join(", ")}` : "",
  ].filter(Boolean);

  return {
    displayName,
    age,
    ageRange: ageRange(age),
    sex,
    country,
    conditionNames,
    medNames,
    abnormalObs,
    allergyNames,
    symptoms: conditionNames,
    narrative: narrativeParts.join("\n"),
    patientId: patient?.id ?? "",
  };
}

function requireSmartSession(req: Request, res: Response, next: NextFunction) {
  if (!req.session?.smart?.accessToken) {
    return res.status(401).json({ error: "No active SMART session — relaunch from Epic" });
  }
  next();
}

export function registerSmartRoutes(app: Express): void {
  const clientId = process.env.EPIC_CLIENT_ID;
  const clientSecret = process.env.EPIC_CLIENT_SECRET;
  const appBaseUrl = (process.env.APP_BASE_URL ?? `http://localhost:${process.env.PORT ?? 5000}`).replace(/\/$/, "");
  const port = process.env.PORT ?? 5000;

  // ── 1. EHR Launch (Epic opens this URL) ──────────────────────────────────────
  app.get("/smart/launch", async (req: Request, res: Response) => {
    const { iss, launch } = req.query as { iss?: string; launch?: string };

    if (!iss) return res.status(400).send("Missing iss parameter from EHR");
    if (!clientId) return res.status(503).send("EPIC_CLIENT_ID not configured on server");

    try {
      const config: any = await fetch(`${iss}/.well-known/smart-configuration`, {
        signal: AbortSignal.timeout(6000),
      }).then(r => r.json());

      const authUrl: string = config.authorization_endpoint;
      const tokenUrl: string = config.token_endpoint;
      const state = crypto.randomBytes(16).toString("hex");

      req.session.smart = { iss, fhirBase: iss, authUrl, tokenUrl, state };

      const params = new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: `${appBaseUrl}/smart/callback`,
        scope: SMART_SCOPES,
        state,
        aud: iss,
        ...(launch ? { launch } : {}),
      });

      res.redirect(`${authUrl}?${params}`);
    } catch (err: any) {
      console.error("[smart] launch discovery error:", err.message);
      res.status(500).send(`SMART discovery failed: ${err.message}`);
    }
  });

  // ── 2. OAuth Callback ─────────────────────────────────────────────────────────
  app.get("/smart/callback", async (req: Request, res: Response) => {
    const { code, state, error, error_description } = req.query as Record<string, string>;

    if (error) {
      return res.status(400).send(`Epic authorization error: ${error} — ${error_description ?? ""}`);
    }
    if (!code) return res.status(400).send("Missing authorization code");

    const smart = req.session?.smart;
    if (!smart) return res.status(400).send("No SMART session — please relaunch from Epic");
    if (state !== smart.state) return res.status(400).send("State mismatch — possible CSRF attack");
    if (!clientId || !clientSecret) return res.status(503).send("EPIC credentials not configured");

    try {
      const tokenRes = await fetch(smart.tokenUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: `${appBaseUrl}/smart/callback`,
          client_id: clientId,
          client_secret: clientSecret,
        }).toString(),
        signal: AbortSignal.timeout(10000),
      });

      if (!tokenRes.ok) {
        const body = await tokenRes.text();
        console.error("[smart] token exchange failed:", tokenRes.status, body);
        return res.status(502).send(`Token exchange failed (${tokenRes.status})`);
      }

      const tokens: any = await tokenRes.json();
      req.session.smart = {
        ...smart,
        accessToken: tokens.access_token,
        patientId: tokens.patient ?? "",
      };

      console.log(`[smart] session established — patient: ${tokens.patient ?? "none"}`);
      res.redirect("/smart/app");
    } catch (err: any) {
      console.error("[smart] callback error:", err.message);
      res.status(500).send(`Token exchange error: ${err.message}`);
    }
  });

  // ── 3. Patient Context (FHIR → Atlas schema) ─────────────────────────────────
  app.get("/smart/patient-context", requireSmartSession, async (req: Request, res: Response) => {
    const { accessToken, patientId, fhirBase } = req.session.smart!;
    const headers = { Authorization: `Bearer ${accessToken}`, Accept: "application/fhir+json" };

    const [patient, conditions, observations, medications, allergies] = await Promise.allSettled([
      fhirGet(`${fhirBase}/Patient/${patientId}`, headers),
      fhirGet(`${fhirBase}/Condition?patient=${patientId}&clinical-status=active&_count=20`, headers),
      fhirGet(`${fhirBase}/Observation?patient=${patientId}&_sort=-date&_count=15`, headers),
      fhirGet(`${fhirBase}/MedicationRequest?patient=${patientId}&status=active&_count=10`, headers),
      fhirGet(`${fhirBase}/AllergyIntolerance?patient=${patientId}&_count=10`, headers),
    ]);

    res.json(buildPatientContext(patient, conditions, observations, medications, allergies));
  });

  // ── 4. DDx Proxy (patient context → Atlas DDx) ───────────────────────────────
  app.post("/smart/ddx", requireSmartSession, async (req: Request, res: Response) => {
    const { presentation, mode } = req.body as { presentation: string; mode?: string };
    if (!presentation || presentation.trim().length < 20) {
      return res.status(400).json({ error: "Clinical presentation too short (min 20 chars)" });
    }
    const endpoint = mode === "panel" ? "/api/ddx/panel-review" : "/api/ddx/generate";
    try {
      const result = await fetch(`http://localhost:${port}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ presentation }),
        signal: AbortSignal.timeout(60000),
      });
      const data = await result.json();
      res.status(result.status).json(data);
    } catch (err: any) {
      console.error("[smart] ddx proxy error:", err.message);
      res.status(502).json({ error: `DDx proxy error: ${err.message}` });
    }
  });

  // ── 5. Submit Case to Atlas Network ──────────────────────────────────────────
  app.post("/smart/submit-case", requireSmartSession, async (req: Request, res: Response) => {
    const { narrative, symptoms, ageRange: ar, sex, country, workingDx } = req.body;
    if (!narrative || narrative.trim().length < 20) {
      return res.status(400).json({ error: "Narrative too short" });
    }
    try {
      const result = await fetch(`http://localhost:${port}/api/cases`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "ongoing",
          narrative,
          symptoms: symptoms ?? [],
          ageRange: ar,
          sex,
          country,
          workingDx,
        }),
        signal: AbortSignal.timeout(10000),
      });
      const data = await result.json();
      res.status(result.status).json(data);
    } catch (err: any) {
      console.error("[smart] submit-case error:", err.message);
      res.status(502).json({ error: `Case submit error: ${err.message}` });
    }
  });

  // ── Dev helper: sandbox session inject (sandbox only, no-op in production) ───
  if (process.env.NODE_ENV !== "production") {
    app.post("/smart/dev-session", (req: Request, res: Response) => {
      const { accessToken, patientId, fhirBase } = req.body;
      req.session.smart = {
        iss: fhirBase,
        fhirBase,
        authUrl: "",
        tokenUrl: "",
        state: "dev",
        accessToken,
        patientId,
      };
      res.json({ ok: true });
    });
  }
}
