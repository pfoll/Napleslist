import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

type DeploymentEnabled =
  | boolean
  | Record<string, boolean>;

type VercelGitConfig = {
  git?: {
    deploymentEnabled?: DeploymentEnabled;
  };
};

function readVercelConfig(): VercelGitConfig {
  return JSON.parse(
    readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"),
  ) as VercelGitConfig;
}

/**
 * Mirror Vercel's documented matching: unspecified branches default to true;
 * if a branch matches multiple rules and any rule is true, a deployment occurs.
 * See https://vercel.com/docs/project-configuration/git-configuration
 */
function isGitDeploymentEnabled(
  deploymentEnabled: DeploymentEnabled | undefined,
  branch: string,
): boolean {
  if (deploymentEnabled === undefined) return true;
  if (typeof deploymentEnabled === "boolean") return deploymentEnabled;

  const entries = Object.entries(deploymentEnabled);
  const matches: boolean[] = [];
  for (const [pattern, enabled] of entries) {
    if (pattern === branch || pattern === "*") {
      matches.push(enabled);
      continue;
    }
    if (pattern.endsWith("*")) {
      const prefix = pattern.slice(0, -1);
      if (branch.startsWith(prefix)) {
        matches.push(enabled);
      }
    }
  }
  if (matches.length === 0) return true;
  return matches.some((value) => value === true);
}

describe("vercel git.deploymentEnabled", () => {
  it("keeps automatic deployments enabled for main", () => {
    const config = readVercelConfig();
    const rules = config.git?.deploymentEnabled;
    assert.ok(rules && typeof rules === "object");
    assert.equal(
      (rules as Record<string, boolean>).main,
      true,
      "main must stay deploy-enabled for production",
    );
    assert.equal(isGitDeploymentEnabled(rules, "main"), true);
  });

  it("disables automatic deployments for ordinary PR branches", () => {
    const config = readVercelConfig();
    const rules = config.git?.deploymentEnabled;
    assert.equal(isGitDeploymentEnabled(rules, "cursor/example-2b7f"), false);
    assert.equal(isGitDeploymentEnabled(rules, "feature/ui-tweak"), false);
  });

  it("allows opt-in preview branches named preview-*", () => {
    const config = readVercelConfig();
    const rules = config.git?.deploymentEnabled;
    assert.equal(isGitDeploymentEnabled(rules, "preview-studio-qa"), true);
    assert.equal(isGitDeploymentEnabled(rules, "preview/other"), false);
  });
});
