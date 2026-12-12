import "server-only";
import { computeCover, type CoverResult } from "./index";
import { listChecklists } from "@/lib/db/queries/checklists";
import {
  listActivePolicyFacts,
  factsForCategory,
  type PolicyFact,
} from "@/lib/db/queries/policyFacts";
import { listServices, type ServiceWithAppliance } from "@/lib/db/queries/services";

export type CoverCardData = {
  service: ServiceWithAppliance;
  cover: CoverResult;
  checks: string[];
  policy: PolicyFact[];
};

export type CoverBundle = {
  cards: CoverCardData[];
  samePro: PolicyFact | null;
};

export async function loadCoverCards(workspaceId: string): Promise<CoverBundle> {
  const [services, facts, lists] = await Promise.all([
    listServices(workspaceId),
    listActivePolicyFacts(),
    listChecklists(),
  ]);
  const now = new Date();
  return {
    cards: services.map((service) => ({
      service,
      cover: computeCover(service.serviceDate, service.warrantyDays, now),
      checks: lists[service.category] ?? [],
      policy: factsForCategory(facts, service.category),
    })),
    samePro: facts.find((f) => f.key === "same_professional") ?? null,
  };
}
