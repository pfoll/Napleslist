import { NextResponse } from "next/server";
import {
  STORAGE_UNAVAILABLE_BANNER,
  isStorageUnavailableError,
} from "@/lib/blob-access";

export function storageUnavailableResponse(error?: unknown): NextResponse {
  const errorClass = isStorageUnavailableError(error)
    ? error.errorClass
    : "unavailable";
  return NextResponse.json(
    {
      error: STORAGE_UNAVAILABLE_BANNER,
      storageAvailable: false,
      errorClass,
    },
    { status: 503 },
  );
}

export async function runStorageAware(
  run: () => Promise<Response>,
): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    if (isStorageUnavailableError(error)) {
      return storageUnavailableResponse(error);
    }
    throw error;
  }
}

export async function withStorageGuard<T>(
  run: () => Promise<T>,
): Promise<T | NextResponse> {
  try {
    return await run();
  } catch (error) {
    if (isStorageUnavailableError(error)) {
      return storageUnavailableResponse(error);
    }
    throw error;
  }
}
