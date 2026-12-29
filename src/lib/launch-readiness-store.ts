import {
  assertStorageWritable,
  blobTokenPresent,
  getStorageAvailability,
  invalidateBlobTextCache,
  readPrivateBlobText,
  shouldRetryUnavailableBlobRead,
  throwIfUnavailable,
  writePrivateBlobText,
  StorageUnavailableError,
} from "@/lib/blob-access";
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
  return blobTokenPresent();
}

async function readBlobState(): Promise<LaunchReadinessPersistedState | null> {
  const outcome = await readPrivateBlobText(LAUNCH_READINESS_BLOB_PATH);
  throwIfUnavailable(outcome);
  if (outcome.kind === "missing") return null;
  if (!outcome.text.trim()) return null;
  return parseLaunchReadinessState(JSON.parse(outcome.text) as unknown);
}

async function writeBlobState(state: LaunchReadinessPersistedState): Promise<void> {
  assertStorageWritable();
  await writePrivateBlobText(LAUNCH_READINESS_BLOB_PATH, JSON.stringify(state));
  invalidateBlobTextCache(LAUNCH_READINESS_BLOB_PATH);
}

function memoryState(): LaunchReadinessPersistedState {
  if (!globalLaunchReadiness.__naplesLaunchReadiness) {
    globalLaunchReadiness.__naplesLaunchReadiness = emptyLaunchReadinessState();
  }
  return globalLaunchReadiness.__naplesLaunchReadiness;
}

export async function loadLaunchReadinessState(): Promise<LaunchReadinessPersistedState> {
  if (!blobEnabled()) return memoryState();
  if (
    !getStorageAvailability().available &&
    !shouldRetryUnavailableBlobRead()
  ) {
    globalLaunchReadiness.__naplesLaunchReadiness = undefined;
    const availability = getStorageAvailability();
    throw new StorageUnavailableError(
      availability.lastErrorClass ?? "unavailable",
    );
  }
  const remote = await readBlobState();
  if (remote) {
    globalLaunchReadiness.__naplesLaunchReadiness = remote;
    return remote;
  }
  // Clean missing: ephemeral empty. Never seed-write on read.
  return emptyLaunchReadinessState();
}

async function persistLaunchReadinessState(
  state: LaunchReadinessPersistedState,
): Promise<LaunchReadinessPersistedState> {
  if (blobEnabled()) assertStorageWritable();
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
