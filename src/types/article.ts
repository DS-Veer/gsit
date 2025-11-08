export type GSPaper = "GS1" | "GS2" | "GS3" | "GS4";

export interface Article {
  id: string;
  date: string;
  source: string;
  title: string;
  summary: string;
  gsPapers: GSPaper[];
  staticTopics: string[];
  detailedAnalysis: string;
  conceptExplanation: string;
  prelimsPointers: string;
  tags: string[];
  relevanceRating: number;
  createdAt: string;
  updatedAt: string;
}

export const GS_PAPERS: GSPaper[] = ["GS1", "GS2", "GS3", "GS4"];

export const STATIC_TOPICS = [
  "Indian History",
  "Art and Culture",
  "Geography",
  "Society and Social Issues",
  "Constitution and Polity",
  "Governance",
  "International Relations",
  "Internal Security",
  "Science and Technology",
  "Economic Development",
  "Agriculture",
  "Environment and Biodiversity",
  "Disaster Management",
  "Ethics and Integrity",
];

export const COMMON_TAGS = [
  "Current Affairs",
  "Government Schemes",
  "Reports and Indices",
  "International Organizations",
  "National Issues",
  "State Issues",
  "Economic Policy",
  "Foreign Policy",
  "Defense",
  "Education",
  "Health",
  "Infrastructure",
  "Energy",
];
