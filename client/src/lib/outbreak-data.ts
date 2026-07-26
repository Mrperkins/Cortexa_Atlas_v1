import type { DataEnvironment, SignalType } from "@shared/runtime";

export type Severity = "critical" | "high" | "moderate" | "watch" | "unknown";
export type DiseaseClass = "viral" | "bacterial" | "parasitic" | "prion" | "rare" | "unknown";

export const SEV_COLOR: Record<Severity, string> = { critical: "#C0392B", high: "#D97706", moderate: "#2196A6", watch: "#0A7C6E", unknown: "#9C9690" };
export const DCLS_COLOR: Record<DiseaseClass, string> = { viral: "#8B5CF6", bacterial: "#D97706", parasitic: "#16a34a", prion: "#C0392B", rare: "#2196A6", unknown: "#9C9690" };

export const REGION_NORM: Record<string, string> = {
  "SE Asia": "Asia", "S. Asia": "Asia", "E. Asia": "Asia", "C. Asia": "Asia",
  "W. Africa": "Africa", "E. Africa": "Africa", "C. Africa": "Africa", "S. Africa": "Africa",
  "N. America": "Americas", "S. America": "Americas",
  "Europe": "Europe", "Middle East": "Middle East", "Oceania": "Oceania",
};

export interface OutbreakAlert {
  id: string;
  recordKind?: "signal";
  signalType?: SignalType;
  dataEnvironment?: DataEnvironment;
  synthetic?: boolean;
  isEpidemiologicalEvent?: boolean;
  source: string;
  title: string;
  disease: string;
  country: string;
  region: string;
  lat: number | null;
  lng: number | null;
  severity: Severity;
  dclass: DiseaseClass;
  date: string | null;
  cases: number | null;
  deaths: number | null;
  novel: boolean | null;
  observedCount?: number;
  unresolvedRecordCount?: number;
  geographicPrecision?: "exact" | "facility" | "city" | "county" | "country" | "multi_country" | "unknown";
  limitations?: string[];
  summary: string;
}

const DEMO_OUTBREAK_FIXTURES: OutbreakAlert[] = [
  {id:"ALT-001",source:"ProMED",title:"Dengue Variant B -- SE Asia surge",disease:"Dengue",country:"Thailand",region:"SE Asia",lat:13.75,lng:100.52,severity:"critical",dclass:"viral",date:"2025-03-09",cases:12480,deaths:34,novel:false,summary:"Cluster of severe dengue with atypical haemorrhagic features across 6 provinces. Variant B shows partial immune escape. Vector surveillance expanded."},
  {id:"ALT-002",source:"WHO DON",title:"Unknown paediatric encephalitis cluster",disease:"Unknown",country:"Nigeria",region:"W. Africa",lat:9.08,lng:8.67,severity:"critical",dclass:"unknown",date:"2025-03-08",cases:23,deaths:7,novel:true,summary:"Paediatric encephalitis cluster in Kano state. Cause undetermined. CSF analysis inconclusive. Rapid investigation team deployed."},
  {id:"ALT-003",source:"HealthMap",title:"Mpox clade Ib -- expanding to new districts",disease:"Mpox",country:"DRC",region:"C. Africa",lat:-4.32,lng:15.32,severity:"critical",dclass:"viral",date:"2025-03-08",cases:891,deaths:12,novel:false,summary:"Clade Ib mpox expanding into 3 additional health zones in South Kivu. Sexual transmission network identified. Vaccination campaign ongoing."},
  {id:"ALT-004",source:"ECDC",title:"Multi-country Listeria -- deli meats",disease:"Listeriosis",country:"Germany",region:"Europe",lat:51.16,lng:10.45,severity:"high",dclass:"bacterial",date:"2025-03-07",cases:47,deaths:3,novel:false,summary:"Multi-country Listeria monocytogenes outbreak linked to processed deli meat. WGS confirms common source. Recall issued across EU."},
  {id:"ALT-005",source:"CDC",title:"Novel influenza A reassortant -- swine origin",disease:"Influenza A H3N2v",country:"United States",region:"N. America",lat:39.50,lng:-98.35,severity:"high",dclass:"viral",date:"2025-03-07",cases:8,deaths:0,novel:true,summary:"H3N2v with avian PB2 gene segment detected in 3 farm workers. Limited human-to-human transmission under investigation."},
  {id:"ALT-006",source:"PAHO",title:"Yellow fever in unvaccinated urban population",disease:"Yellow Fever",country:"Brazil",region:"S. America",lat:-14.24,lng:-51.93,severity:"high",dclass:"viral",date:"2025-03-06",cases:18,deaths:4,novel:false,summary:"Yellow fever cases in non-endemic urban areas of Sao Paulo state. Vaccination coverage gaps identified. Emergency campaign launched."},
  {id:"ALT-007",source:"ProMED",title:"Cholera -- conflict-affected zones",disease:"Cholera",country:"Sudan",region:"E. Africa",lat:12.86,lng:30.22,severity:"high",dclass:"bacterial",date:"2025-03-06",cases:2341,deaths:67,novel:false,summary:"Ongoing cholera outbreak in conflict-affected areas. Access to clean water severely limited. Case fatality rate above 3%."},
  {id:"ALT-008",source:"GOARN",title:"Undiagnosed haemorrhagic fever -- Afar region",disease:"Unknown HF",country:"Ethiopia",region:"E. Africa",lat:9.14,lng:40.49,severity:"critical",dclass:"unknown",date:"2025-03-05",cases:12,deaths:5,novel:true,summary:"Haemorrhagic fever syndrome in Afar region. Initial VHF panel negative. GOARN team mobilised. Samples to WHO reference lab."},
  {id:"ALT-009",source:"MedISys",title:"Pre-XDR TB cluster -- goldmine workers",disease:"MDR-TB",country:"South Africa",region:"S. Africa",lat:-30.56,lng:22.94,severity:"moderate",dclass:"bacterial",date:"2025-03-05",cases:156,deaths:8,novel:false,summary:"Pre-XDR TB cluster among goldmine workers in Gauteng. Contact tracing ongoing. 3 new resistance mutations identified by WGS."},
  {id:"ALT-010",source:"ECDC",title:"Tick-borne encephalitis -- record early season",disease:"TBE",country:"Czech Republic",region:"Europe",lat:49.82,lng:15.47,severity:"moderate",dclass:"viral",date:"2025-03-04",cases:34,deaths:0,novel:false,summary:"TBE cases appearing 6 weeks earlier than historical average. Climate-linked tick range expansion confirmed."},
  {id:"ALT-011",source:"WHO DON",title:"Kala-azar -- severe mortality in malnourished",disease:"Visceral Leishmaniasis",country:"South Sudan",region:"E. Africa",lat:6.88,lng:31.30,severity:"high",dclass:"parasitic",date:"2025-03-04",cases:89,deaths:14,novel:false,summary:"Visceral leishmaniasis outbreak in famine-affected population. High mortality due to co-morbid malnutrition."},
  {id:"ALT-012",source:"CDC",title:"Multi-state Salmonella -- sprout contamination",disease:"Salmonellosis",country:"United States",region:"N. America",lat:39.50,lng:-98.35,severity:"moderate",dclass:"bacterial",date:"2025-03-03",cases:223,deaths:1,novel:false,summary:"Multi-state Salmonella Typhimurium outbreak linked to alfalfa sprouts. 14 hospitalisations. Recall in progress."},
  {id:"ALT-013",source:"outbreak.info",title:"COVID-19 JN.3 subvariant surge",disease:"COVID-19",country:"India",region:"S. Asia",lat:20.59,lng:78.96,severity:"moderate",dclass:"viral",date:"2025-03-03",cases:48900,deaths:89,novel:false,summary:"JN.3 subvariant driving surge in Maharashtra and Karnataka. Immune escape profile under assessment."},
  {id:"ALT-014",source:"ProMED",title:"Rabies cluster -- school exposure event",disease:"Rabies",country:"Indonesia",region:"SE Asia",lat:-0.79,lng:113.92,severity:"high",dclass:"viral",date:"2025-03-02",cases:6,deaths:2,novel:false,summary:"47 schoolchildren with rabies exposure following stray dog attack. Post-exposure prophylaxis supplies critical."},
  {id:"ALT-015",source:"ReliefWeb",title:"Measles outbreak -- refugee settlement",disease:"Measles",country:"Bangladesh",region:"S. Asia",lat:23.68,lng:90.35,severity:"high",dclass:"viral",date:"2025-03-01",cases:412,deaths:6,novel:false,summary:"Measles outbreak in Rohingya refugee settlement. Coverage below herd immunity threshold. Emergency vaccination campaign launched."},
];

export const OUTBREAK_ALERTS: OutbreakAlert[] = DEMO_OUTBREAK_FIXTURES.map(alert => ({
  ...alert,
  recordKind: "signal",
  signalType: "confirmed_infectious_outbreak",
  dataEnvironment: "demo",
  synthetic: true,
  isEpidemiologicalEvent: true,
  geographicPrecision: "country",
  limitations: [
    "Synthetic demonstration fixture. It is not a current clinical or public-health event.",
    "Excluded from federation, export, patient matching, and model evaluation.",
  ],
}));

export interface OutbreakSource {
  id: string;
  name: string;
  org: string;
  key: boolean;
  freq: string;
  type: "alert" | "epi" | "lit";
  status: "unconfigured" | "configured" | "authenticated" | "healthy" | "error";
  lastSuccessfulSync: string | null;
  lastAttemptedSync: string | null;
  recordsImported: number | null;
  currentLag: string | null;
  errorState: string | null;
  license: string | null;
  permittedUses: string[];
  dataQuality: "unknown" | "limited" | "verified";
  geographicCoverage: string | null;
}

const OUTBREAK_SOURCE_CATALOG = [
  {id:"promed",name:"ProMED",org:"ISID",key:false,freq:"Continuous",type:"alert"},
  {id:"who_don",name:"WHO DON",org:"WHO",key:false,freq:"As published",type:"alert"},
  {id:"cdc",name:"CDC HAN",org:"CDC",key:false,freq:"Real-time",type:"alert"},
  {id:"healthmap",name:"HealthMap",org:"Harvard/BCH",key:true,freq:"Real-time",type:"alert"},
  {id:"ecdc",name:"ECDC Threats",org:"EU Commission",key:false,freq:"Daily",type:"alert"},
  {id:"paho",name:"PAHO",org:"WHO Americas",key:false,freq:"As published",type:"alert"},
  {id:"reliefweb",name:"ReliefWeb",org:"UN OCHA",key:true,freq:"Real-time",type:"alert"},
  {id:"goarn",name:"GOARN",org:"WHO",key:false,freq:"As published",type:"alert"},
  {id:"medisys",name:"MedISys",org:"EU JRC",key:false,freq:"Continuous",type:"alert"},
  {id:"outbreak",name:"outbreak.info",org:"Scripps/CDCBI",key:true,freq:"Daily",type:"alert"},
  {id:"globalh",name:"Global.health",org:"Harvard",key:false,freq:"Real-time",type:"alert"},
  {id:"who_gho",name:"WHO GHO",org:"WHO",key:false,freq:"Annual",type:"epi"},
  {id:"ecdc_surv",name:"ECDC Surveillance",org:"ECDC",key:false,freq:"Weekly",type:"epi"},
  {id:"cdc_wonder",name:"CDC WONDER/NNDSS",org:"CDC",key:false,freq:"Weekly",type:"epi"},
  {id:"flunet",name:"FluNet",org:"WHO",key:false,freq:"Weekly",type:"epi"},
  {id:"worldbank",name:"World Bank HNP",org:"World Bank",key:false,freq:"Annual",type:"epi"},
  {id:"orphanet",name:"Orphanet",org:"INSERM",key:false,freq:"Continuous",type:"epi"},
  {id:"openfda",name:"OpenFDA FAERS",org:"FDA",key:false,freq:"Quarterly",type:"epi"},
  {id:"pubmed",name:"PubMed",org:"NCBI/NLM",key:true,freq:"Daily",type:"lit"},
  {id:"europepmc",name:"Europe PMC",org:"EMBL-EBI",key:false,freq:"Daily",type:"lit"},
  {id:"trials",name:"ClinicalTrials.gov",org:"NIH",key:false,freq:"Daily",type:"lit"},
] satisfies Array<Omit<OutbreakSource,
  "status" | "lastSuccessfulSync" | "lastAttemptedSync" | "recordsImported" |
  "currentLag" | "errorState" | "license" | "permittedUses" | "dataQuality" |
  "geographicCoverage"
>>;

export const OUTBREAK_SOURCES: OutbreakSource[] = OUTBREAK_SOURCE_CATALOG.map(source => ({
  ...source,
  status: "unconfigured",
  lastSuccessfulSync: null,
  lastAttemptedSync: null,
  recordsImported: null,
  currentLag: null,
  errorState: null,
  license: null,
  permittedUses: [],
  dataQuality: "unknown",
  geographicCoverage: null,
}));

export interface OutbreakStudy {
  id: string;
  source: string;
  title: string;
  journal: string;
  date: string;
  disease: string;
  country: string;
  oa: boolean;
}

export const OUTBREAK_STUDIES: OutbreakStudy[] = [
  {id:"PMID-38291044",source:"PubMed",title:"Novel MEFV mutation causing atypical FMF -- case series",journal:"J Rare Dis",date:"2025-02",disease:"FMF",country:"Turkey",oa:true},
  {id:"EMID-9291023",source:"Europe PMC",title:"Undiagnosed encephalitis in sub-Saharan Africa: 5-year retrospective",journal:"Lancet Neurol",date:"2025-01",disease:"Unknown Encephalitis",country:"Nigeria",oa:true},
  {id:"PMID-38187234",source:"PubMed",title:"Anti-GQ1b negative Bickerstaff brainstem encephalitis -- pitfalls",journal:"JNNP",date:"2025-01",disease:"Bickerstaff Enc.",country:"Japan",oa:false},
  {id:"NCT06112938",source:"ClinicalTrials",title:"Undiagnosed Diseases Network: novel variant phenotyping",journal:"Recruiting -- Phase N/A",date:"2024-09",disease:"Undiagnosed",country:"United States",oa:true},
  {id:"EMID-8829112",source:"Europe PMC",title:"Visceral leishmaniasis mimicking autoimmune hepatitis",journal:"IDCases",date:"2025-02",disease:"Leishmaniasis",country:"Brazil",oa:true},
  {id:"PMID-38044921",source:"PubMed",title:"Wilson disease as acute psychiatric illness -- diagnostic delay",journal:"Hepatology",date:"2024-12",disease:"Wilson Disease",country:"India",oa:false},
  {id:"EMID-7723401",source:"Europe PMC",title:"Mpox clade Ib severe neurological complications -- case series",journal:"NEJM",date:"2025-03",disease:"Mpox",country:"DRC",oa:true},
  {id:"NCT06089234",source:"ClinicalTrials",title:"RARE-X: Patient-reported outcomes in ultra-rare genetic conditions",journal:"Recruiting -- Observational",date:"2024-10",disease:"Rare/Genetic",country:"Multi-country",oa:true},
];

export const OUTBREAK_TICKER = OUTBREAK_ALERTS.slice(0, 8).map(a => ({
  flag: ({"Thailand":"\u{1F1F9}\u{1F1ED}","Nigeria":"\u{1F1F3}\u{1F1EC}","DRC":"\u{1F1E8}\u{1F1E9}","Germany":"\u{1F1E9}\u{1F1EA}","United States":"\u{1F1FA}\u{1F1F8}","Brazil":"\u{1F1E7}\u{1F1F7}","Sudan":"\u{1F1F8}\u{1F1E9}","Ethiopia":"\u{1F1EA}\u{1F1F9}"} as Record<string, string>)[a.country] || "\u{1F310}",
  text: `${a.country} -- ${a.disease} -- ${a.cases?.toLocaleString() || "--"} cases`,
  urgent: a.severity === "critical",
}));

export const REGIONS = ["All", "Africa", "Americas", "Asia", "Europe", "Middle East", "Oceania"] as const;
export const DCLASSES = ["All", "Viral", "Bacterial", "Parasitic", "Prion", "Unknown", "Rare"] as const;
export const SEVERITIES = ["All", "Critical", "High", "Moderate", "Watch", "Unknown"] as const;
