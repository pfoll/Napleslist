import {
  BlobAccessError,
  BlobNotFoundError,
  BlobServiceNotAvailable,
  BlobServiceRateLimited,
  BlobStoreNotFoundError,
  BlobStoreSuspendedError,
  get,
  head,
  list,
  put,
} from "@vercel/blob";
import type {
  OpsStore,
  OpsStoreCompareAndSetResult,
  OpsStoreGetResult,
  OpsStoreHeadResult,
  OpsStoreListItem,
  OpsStoreMgetItem,
} from "@/lib/ops-backend";
import { revisionForOpsText } from "@/lib/ops-revision";

function classifyBlobError(error: unknown): { errorClass: string; message: string } {
  if (error instanceof BlobStoreSuspendedError) {
    return { errorClass: "BlobStoreSuspendedError", message: error.message };
  }
  if (error instanceof BlobAccessError) {
    return { errorClass: "BlobAccessError", message: error.message };
  }
  if (error instanceof BlobServiceNotAvailable) {
    return { errorClass: "BlobServiceNotAvailable", message: error.message };
  }
  if (error instanceof BlobServiceRateLimited) {
    return { errorClass: "BlobServiceRateLimited", message: error.message };
  }
  if (error instanceof BlobStoreNotFoundError) {
    return { errorClass: "BlobStoreNotFoundError", message: error.message };
  }
  if (error instanceof BlobNotFoundError) {
    return { errorClass: "BlobNotFoundError", message: error.message };
  }
  if (error && typeof error === "object" && "message" in error) {
    const message = String((error as { message?: unknown }).message ?? "Blob error");
    const name =
      "name" in error && typeof (error as { name?: unknown }).name === "string"
        ? String((error as { name: string }).name)
        : "BlobError";
    return { errorClass: name, message };
  }
  return { errorClass: "BlobError", message: "Blob storage unavailable" };
}

export function createVercelBlobOpsStore(): OpsStore {
  return {
    id: "vercel-blob",

    isConfigured(): boolean {
      return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
    },

    availability() {
      const configured = Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
      return { configured, available: configured };
    },

    async get(key: string): Promise<OpsStoreGetResult> {
      try {
        const result = await get(key, {
          access: "private",
          useCache: false,
        });
        if (!result) return { kind: "missing" };
        if (result.statusCode !== 200 || !result.stream) {
          return {
            kind: "unavailable",
            errorClass: `http-${result.statusCode}`,
            message: "Blob storage unavailable",
          };
        }
        const text = await new Response(result.stream).text();
        const size = result.blob.size ?? Buffer.byteLength(text, "utf8");
        return { kind: "ok", text, size, revision: revisionForOpsText(text) };
      } catch (error) {
        if (error instanceof BlobNotFoundError) return { kind: "missing" };
        const classified = classifyBlobError(error);
        return {
          kind: "unavailable",
          errorClass: classified.errorClass,
          message: classified.message,
        };
      }
    },

    async mget(keys: string[]): Promise<OpsStoreMgetItem[]> {
      const items: OpsStoreMgetItem[] = [];
      for (const key of keys) {
        items.push({ key, result: await this.get(key) });
      }
      return items;
    },

    async compareAndSet(
      key: string,
      _expectedRevision: string,
      text: string,
    ): Promise<OpsStoreCompareAndSetResult> {
      await this.put(key, text);
      return { kind: "ok", revision: revisionForOpsText(text) };
    },

    async put(key: string, text: string): Promise<void> {
      await put(key, text, {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "application/json",
        cacheControlMaxAge: 60,
      });
    },

    async listPrefix(prefix: string): Promise<OpsStoreListItem[]> {
      const listed = await list({ prefix, limit: 100 });
      return listed.blobs.map((blob) => ({
        pathname: blob.pathname.replace(/^\//, ""),
        size: blob.size,
      }));
    },

    async head(key: string): Promise<OpsStoreHeadResult | null> {
      try {
        const result = await head(key);
        return { pathname: result.pathname, size: result.size };
      } catch (error) {
        if (error instanceof BlobNotFoundError) return null;
        throw error;
      }
    },
  };
}
