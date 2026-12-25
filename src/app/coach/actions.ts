"use server";

import { revalidatePath } from "next/cache";
import { decideProposal } from "@/db/coach";
import { clearCoachMessages } from "@/db/science";
import { todayInParis } from "@/lib/dates";
import { parseUuid } from "@/lib/form";

export async function clearCoachAction(): Promise<void> {
  await clearCoachMessages();
  revalidatePath("/coach");
}

export type DecisionState = { message: string } | null;

/** Accepter ou refuser une modification du plan proposée par le coach (D07). */
export async function decideProposalAction(_previous: DecisionState, formData: FormData): Promise<DecisionState> {
  const id = parseUuid(formData.get("id"));
  const accept = formData.get("decision") === "accept";
  if (!id) return { message: "Proposition introuvable." };
  try {
    const ok = await decideProposal(id, accept, todayInParis());
    revalidatePath("/", "layout");
    if (!ok) return { message: "La séance a changé entre-temps : le plan n'a pas été modifié." };
    return { message: accept ? "Plan modifié." : "Proposition refusée, le plan reste inchangé." };
  } catch (e) {
    console.error("[coach] décision :", e);
    return { message: "Enregistrement impossible. Réessaie." };
  }
}
