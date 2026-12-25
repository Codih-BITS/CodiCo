import { App } from "octokit";

/**
 * The CodiCo GitHub App. `getInstallationOctokit(installationId)` gives a
 * GitHub API client that can read the repos where the app is installed.
 */
export function getGitHubApp() {
  const appId = process.env.GITHUB_APP_ID;
  // If the key was pasted with literal "\n" instead of real line breaks, fix it.
  const privateKey = process.env.GITHUB_APP_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!appId || !privateKey) throw new Error("GitHub App env vars are not set");
  return new App({ appId, privateKey });
}
