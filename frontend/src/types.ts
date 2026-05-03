export type Severity = "critical" | "high" | "medium" | "low" | "info";
export type ThreatType = "cve" | "threat_actor" | "dark_web" | "other";

export interface Threat {
  id: string;
  title: string;
  description: string;
  source: string;
  severity: Severity;
  threat_type: ThreatType;
  tags: string[];
  reference_url: string | null;
  published_at: string | null;
  created_at: string | null;
}

export interface ThreatListResponse {
  items: Threat[];
  total: number;
  skip: number;
  limit: number;
}

export interface UserPublic {
  id: string;
  email: string;
  name: string;
}
