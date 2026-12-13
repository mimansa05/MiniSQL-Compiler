import {
  BUNDLED_TESTCASES,
  compileInBrowser,
  runTestSuiteInBrowser,
} from "./browserFallbackCompiler";

let useBrowserFallback = false;

async function fetchJsonSafe(url, options) {
  const res = await fetch(url, options);
  const contentType = res.headers.get("content-type") || "";
  if (!res.ok || !contentType.includes("application/json")) {
    throw new Error("Java compiler bridge unavailable");
  }
  return res.json();
}

/** Fetches backend health status; falls back to browser engine on static deployments (Vercel). */
export async function fetchHealth() {
  try {
    const data = await fetchJsonSafe("/api/health");
    if (data && data.ok) {
      useBrowserFallback = false;
      return data;
    }
  } catch {
    // Expected on static hosting such as Vercel
  }
  useBrowserFallback = true;
  return { ok: true, backend: "Browser Engine", staticFallback: true };
}

/** Fetches all valid & invalid testcases from local Java bridge or bundled fallback. */
export async function fetchTestcases() {
  if (!useBrowserFallback) {
    try {
      return await fetchJsonSafe("/api/testcases");
    } catch {
      useBrowserFallback = true;
    }
  }
  return { testcases: BUNDLED_TESTCASES };
}

/** Compiles MiniSQL live via Java backend locally, or browser engine on Vercel. */
export async function compileSource(source) {
  if (!useBrowserFallback) {
    try {
      return await fetchJsonSafe("/api/compile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source }),
      });
    } catch {
      useBrowserFallback = true;
    }
  }
  return compileInBrowser(source);
}

/** Runs all 15 testcases via Java backend locally, or browser engine on Vercel. */
export async function runTestSuite() {
  if (!useBrowserFallback) {
    try {
      return await fetchJsonSafe("/api/run-tests", { method: "POST" });
    } catch {
      useBrowserFallback = true;
    }
  }
  return runTestSuiteInBrowser();
}
