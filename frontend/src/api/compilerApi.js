/** Fetches backend health status from the Vite Java bridge. */
export async function fetchHealth() {
  const res = await fetch("/api/health");
  if (!res.ok) throw new Error("Failed to check compiler backend health");
  return res.json();
}

/** Fetches all valid & invalid testcases from testcases/. */
export async function fetchTestcases() {
  const res = await fetch("/api/testcases");
  if (!res.ok) throw new Error("Failed to load MiniSQL testcases");
  return res.json();
}

/** Compiles MiniSQL source code live through minisql.Main. */
export async function compileSource(source) {
  const res = await fetch("/api/compile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Compilation request failed");
  }
  return data;
}

/** Runs all 15 testcases through the untouched Java compiler backend. */
export async function runTestSuite() {
  const res = await fetch("/api/run-tests", {
    method: "POST",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Test suite run failed");
  }
  return data;
}
