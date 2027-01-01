import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** Uncompressed App Router first-load baselines from .next chunk files. */
export const FIRST_LOAD_JS_BASELINE_BYTES = {
  "/": 410_000,
  "/services": 415_000,
} as const;

export type FirstLoadRoute = keyof typeof FIRST_LOAD_JS_BASELINE_BYTES;

type AppBuildManifest = {
  pages?: Record<string, string[]>;
};

type BuildManifest = {
  rootMainFiles?: string[];
};

export function appRouterManifestKey(route: FirstLoadRoute): string {
  return route === "/" ? "/page" : `${route}/page`;
}

export function measureAppRouterFirstLoadBytes(
  repoRoot: string,
  route: FirstLoadRoute,
): { bytes: number; files: string[]; missingFiles: string[] } {
  const nextDir = join(repoRoot, ".next");
  const appManifestPath = join(nextDir, "app-build-manifest.json");
  const buildManifestPath = join(nextDir, "build-manifest.json");

  if (!existsSync(appManifestPath) || !existsSync(buildManifestPath)) {
    return { bytes: 0, files: [], missingFiles: [] };
  }

  const appManifest = JSON.parse(
    readFileSync(appManifestPath, "utf8"),
  ) as AppBuildManifest;
  const buildManifest = JSON.parse(
    readFileSync(buildManifestPath, "utf8"),
  ) as BuildManifest;

  const key = appRouterManifestKey(route);
  const files = [
    ...(buildManifest.rootMainFiles ?? []),
    ...(appManifest.pages?.[key] ?? []),
  ];

  const seen = new Set<string>();
  const uniqueFiles: string[] = [];
  for (const file of files) {
    if (seen.has(file)) continue;
    seen.add(file);
    uniqueFiles.push(file);
  }

  let bytes = 0;
  const missingFiles: string[] = [];
  for (const file of uniqueFiles) {
    const full = join(nextDir, file);
    if (!existsSync(full)) {
      missingFiles.push(file);
      continue;
    }
    bytes += statSync(full).size;
  }

  return { bytes, files: uniqueFiles, missingFiles };
}

export function firstLoadJsBudgetCap(route: FirstLoadRoute): number {
  return Math.ceil(FIRST_LOAD_JS_BASELINE_BYTES[route] * 1.1);
}

export function isCiEnvironment(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.CI === "true" || env.CI === "1";
}

/** Only the prebuild script may skip missing App Router manifests. */
export function allowMissingFirstLoadManifests(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.FIRST_LOAD_JS_PREBUILD === "1";
}
