import { get, put } from "@vercel/blob";
import {
  LAUNCH_READINESS_BLOB_PATH,
  applyLaunchReadinessToggle,
  buildLaunchReadinessSnapshot,
  emptyLaunchReadinessState,
  parseLaunchReadinessState,
  type LaunchReadinessGateId,
  type LaunchReadinessPersistedState,
  type LaunchReadinessSnapshot,
  type LaunchReadinessToolId,
} from "@/lib/launch-readiness";
import { listExceptions, listVendors } from "@/lib/store";
import { todayIso } from "@/lib/studio-dates";

const globalLaunchReadiness = globalThis as typeof globalThis & {
  __naplesLaunchReadiness?: LaunchReadinessPersistedState;
};

function blobEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

async function readBlobState(): Promise<LaunchReadinessPersistedState | null> {
  const result = await get(LAUNCH_READINESS_BLOB_PATH, {
    access: "private",
    useCache: false,
  });
  if (!result || result.statusCode !== 200 || !result.stream) return null;
  const text = await new Response(result.stream).text();
  if (!text.trim()) return null;
  return parseLaunchReadinessState(JSON.parse(text) as unknown);
}

async function writeBlobState(state: LaunchReadinessPersistedState): Promise<void> {
  await put(LAUNCH_READINESS_BLOB_PATH, JSON.stringify(state), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
  });
}

function memoryState(): LaunchReadinessPersistedState {
  if (!globalLaunchReadiness.__naplesLaunchReadiness) {
    globalLaunchReadiness.__naplesLaunchReadiness = emptyLaunchReadinessState();
  }
  return globalLaunchReadiness.__naplesLaunchReadiness;
}

export async function loadLaunchReadinessState(): Promise<LaunchReadinessPersistedState> {
  if (!blobEnabled()) return memoryState();
  try {
    const remote = await readBlobState();
    if (remote) {
      globalLaunchReadiness.__naplesLaunchReadiness = remote;
      return remote;
    }
    const seeded = emptyLaunchReadinessState();
    globalLaunchReadiness.__naplesLaunchReadiness = seeded;
    await writeBlobState(seeded);
    return seeded;
  } catch {
    return memoryState();
  }
}

async function persistLaunchReadinessState(
  state: LaunchReadinessPersistedState,
): Promise<LaunchReadinessPersistedState> {
  globalLaunchReadiness.__naplesLaunchReadiness = state;
  if (blobEnabled()) {
    await writeBlobState(state);
  }
  return state;
}

export async function loadLaunchReadinessSnapshot(): Promise<LaunchReadinessSnapshot> {
  const [vendors, exceptions, persisted] = await Promise.all([
    listVendors(),
    listExceptions(),
    loadLaunchReadinessState(),
  ]);
  return buildLaunchReadinessSnapshot({
    vendors,
    exceptions,
    persisted,
    today: todayIso(),
  });
}

export async function toggleLaunchReadiness(input: {
  action: "mark-done" | "reopen";
  gateId: LaunchReadinessGateId;
  toolId?: LaunchReadinessToolId;
  note?: string | null;
}): Promise<LaunchReadinessSnapshot> {
  const current = await loadLaunchReadinessState();
  const next = applyLaunchReadinessToggle(current, input);
  await persistLaunchReadinessState(next);
  return loadLaunchReadinessSnapshot();
}

export function resetLaunchReadinessMemoryForTests(): void {
  globalLaunchReadiness.__naplesLaunchReadiness = emptyLaunchReadinessState();
}
