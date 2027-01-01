import { describe, expect, it } from "vitest";
import { runAgent } from "@/lib/agent/loop";
import { createLocalStore } from "@/lib/store/localStore";

describe("runAgent end-to-end with local store", () => {
  it("runs tools, logs agent_steps, and produces pending_actions without mutating core tables", async () => {
    const store = createLocalStore("test_user_agent_flow");
    await store.resetDemo();

    const jobsBefore = await store.listJobs();
    const blocksBefore = await store.listJobBlocks({ statuses: ["aktif"] });

    const outcome = await runAgent({
      store,
      input:
        "Buat landing page untuk brand Teh Nusantara, ada katalog produk dan form order, butuh cepat minggu depan.",
    });

    expect(outcome.run.status).toBe("menunggu_persetujuan");
    expect(outcome.steps.length).toBeGreaterThanOrEqual(5);
    expect(outcome.pending_actions.length).toBeGreaterThanOrEqual(1);
    expect(outcome.assistant_message.content.length).toBeGreaterThan(20);

    // Human-in-the-loop guarantee: core jobs and active blocks stay unchanged until approval.
    const jobsAfter = await store.listJobs();
    const blocksAfter = await store.listJobBlocks({ statuses: ["aktif"] });
    expect(jobsAfter.length).toBe(jobsBefore.length);
    expect(blocksAfter.length).toBe(blocksBefore.length);
  });
});
