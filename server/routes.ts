import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { consultMessageSchema, differentialRequestSchema, caseSubmissionSchema, outcomeSubmissionSchema } from "@shared/schema";
import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

async function callClaude(messages: { role: "user" | "assistant"; content: string }[], system: string, maxTokens = 1024): Promise<string> {
  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: maxTokens,
    system,
    messages,
  });
  const block = response.content[0];
  if (block.type === "text") return block.text;
  return "";
}

export async function registerRoutes(server: Server, app: Express): Promise<void> {
  app.get("/api/cases", (_req, res) => {
    res.json(storage.getCases());
  });

  app.get("/api/cases/:id", (req, res) => {
    const c = storage.getCase(req.params.id);
    if (!c) return res.status(404).json({ message: "Case not found" });
    res.json(c);
  });

  app.post("/api/cases", (req, res) => {
    try {
      const data = caseSubmissionSchema.parse(req.body);
      const newId = `SY-${Math.floor(1000 + Math.random() * 9000)}`;
      const newCase = {
        id: newId,
        flag: "XX",
        loc: data.country || "Unknown",
        country: data.country || "Unknown",
        symptoms: data.symptoms?.join(", ") || data.narrative.slice(0, 80),
        tags: [],
        resolved: data.mode === "study",
        dx: data.finalDx || null,
        cracked: data.pivotWhy || null,
        crackedBy: null,
        crackedBySpec: null,
        diagnosisTime: null,
        aiNote: data.mode === "ongoing" ? "New submission \u2014 AI matching initiated" : null,
        experts: [],
        timeline: [
          { label: "Submitted", time: new Date().toLocaleString(), done: true },
          ...(data.mode === "ongoing" ? [{ label: "AI matching active", time: "Ongoing\u2026", done: false }] : []),
        ],
        presentation: data.narrative,
        pearl: data.pearls?.join("; ") || null,
        treatment: data.treatment || null,
        outcome: data.outcome || null,
        followUp: data.followUp || null,
      };
      storage.addCase(newCase);
      res.json({ id: newId, case: newCase });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/alerts", (_req, res) => {
    res.json(storage.getAlerts());
  });

  app.get("/api/specialists", (_req, res) => {
    res.json(storage.getSpecialists());
  });

  app.get("/api/leaderboard/:type", (req, res) => {
    res.json(storage.getLeaderboard(req.params.type));
  });

  app.get("/api/case-studies", (_req, res) => {
    res.json(storage.getCaseStudies());
  });

  app.get("/api/vectors", (_req, res) => {
    res.json(storage.getVectors());
  });

  app.get("/api/profile", (_req, res) => {
    res.json(storage.getUserProfile());
  });

  app.post("/api/outcomes", (req, res) => {
    try {
      const data = outcomeSubmissionSchema.parse(req.body);
      const updated = storage.updateCase(data.caseId, {
        resolved: true,
        dx: data.diagnosis,
        cracked: data.pivot,
        treatment: data.treatment,
        diagnosisTime: data.daysToResolution,
        outcome: "Resolved via outcome loop",
      });
      if (!updated) return res.status(404).json({ message: "Case not found" });
      res.json(updated);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/consult/message", async (req, res) => {
    try {
      const data = consultMessageSchema.parse(req.body);
      const systemPrompt = data.systemContext || "You are an expert clinical AI consultant on the Syndex Health platform. You help clinicians with differential diagnosis, suggest investigations, and discuss clinical reasoning. Be concise, evidence-based, and practical. Format your responses clearly with bullet points where appropriate.";
      const reply = await callClaude(data.messages, systemPrompt, 1024);
      res.json({ reply });
    } catch (e: any) {
      console.error("Consult error:", e);
      res.status(500).json({ message: "AI consultation error", error: e.message });
    }
  });

  app.post("/api/differential", async (req, res) => {
    try {
      const data = differentialRequestSchema.parse(req.body);
      const prompt = `Clinical case narrative: "${data.narrative}". Demographics: ${data.demographics || data.ageRange || "unknown"} ${data.sex || ""}. Return ONLY a JSON array of top 4 differentials: [{"diagnosis":"string","confidence":number (0-100),"basis":"string (max 12 words)","urgency":"high|medium|low","pivot":"string (key confirmatory test, max 10 words)"}]. No other text.`;
      const reply = await callClaude(
        [{ role: "user", content: prompt }],
        "You are a clinical AI differential engine. Return only valid JSON arrays.",
        800,
      );
      const clean = reply.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      res.json(parsed);
    } catch (e: any) {
      console.error("Differential error:", e);
      res.status(500).json({ message: "Differential generation error" });
    }
  });

  app.post("/api/pivot-suggestions", async (req, res) => {
    try {
      const { caseId, symptoms, diagnosis, pivot } = req.body;
      const prompt = `A clinician is closing the outcome loop on a medical case.
Case ID: ${caseId}
Symptoms: ${symptoms || "Unknown"}
Final Diagnosis: ${diagnosis || "Not yet provided"}
Diagnostic Pivot: ${pivot || "Not yet provided"}

Generate 3-4 AI pivot suggestions analyzing why this case was diagnostically challenging and what key learning points emerge. Also generate one clinical pearl.

Return ONLY valid JSON in this format:
{
  "pivots": [
    {"num": 1, "text": "string describing a pivot insight (max 30 words)"},
    {"num": 2, "text": "string"},
    {"num": 3, "text": "string"}
  ],
  "pearl": "A concise clinical pearl learned from this case (max 40 words)"
}`;
      const reply = await callClaude(
        [{ role: "user", content: prompt }],
        "You are a clinical AI analyzing diagnostic pivots for case closure. Return only valid JSON.",
        600,
      );
      const clean = reply.replace(/```json|```/g, "").trim();
      res.json(JSON.parse(clean));
    } catch (e: any) {
      console.error("Pivot suggestions error:", e);
      res.status(500).json({ message: "Pivot suggestion generation error" });
    }
  });

  app.post("/api/image-analysis", async (req, res) => {
    try {
      const { markers, modality, caseContext } = req.body;
      const markerDesc = markers?.length > 0
        ? `${markers.length} regions of interest marked at positions: ${markers.map((m: any) => `(${Math.round(m.x)},${Math.round(m.y)})`).join(", ")}.`
        : "No specific regions marked.";
      const prompt = `Analyze this ${modality || "MRI"} for ${caseContext || "a clinical case"}. ${markerDesc} Provide AI findings as JSON: {"findings":["string","string","string"],"concern_level":"low|moderate|high|critical","recommendation":"string","differential_imaging":["string","string"]}`;
      const reply = await callClaude(
        [{ role: "user", content: prompt }],
        "You are a neuroradiology AI assistant. Analyze imaging findings. Return only valid JSON.",
        600,
      );
      const clean = reply.replace(/```json|```/g, "").trim();
      res.json(JSON.parse(clean));
    } catch (e: any) {
      console.error("Image analysis error:", e);
      res.status(500).json({ message: "Image analysis error" });
    }
  });
}
