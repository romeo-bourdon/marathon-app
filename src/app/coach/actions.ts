"use server";

import { revalidatePath } from "next/cache";
import { clearCoachMessages } from "@/db/science";

export async function clearCoachAction(): Promise<void> {
  await clearCoachMessages();
  revalidatePath("/coach");
}
