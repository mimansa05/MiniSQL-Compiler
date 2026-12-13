import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import {
  compileWithJavaBackend,
  loadTestcases,
  runAllTestcases,
} from "./compilerBridge.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) {
        reject(new Error("Request payload too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function attachCompilerMiddleware(middlewares) {
  middlewares.use(async (req, res, next) => {
    const urlPath = (req.url || "").split("?")[0];
    if (!urlPath.startsWith("/api/")) {
      return next();
    }

    try {
      if (req.method === "GET" && urlPath === "/api/health") {
        const mainClassPath = path.join(REPO_ROOT, "out", "minisql", "Main.class");
        let classReady = false;
        try {
          await fs.access(mainClassPath);
          classReady = true;
        } catch {
          classReady = false;
        }
        return sendJson(res, 200, {
          ok: classReady,
          backend: "Java (minisql.Main)",
          repoRoot: REPO_ROOT,
        });
      }

      if (req.method === "GET" && urlPath === "/api/testcases") {
        const testcases = await loadTestcases(REPO_ROOT);
        return sendJson(res, 200, { testcases });
      }

      if (req.method === "POST" && urlPath === "/api/compile") {
        const body = await readJsonBody(req);
        const source = typeof body.source === "string" ? body.source : "";
        const result = await compileWithJavaBackend(REPO_ROOT, source);
        return sendJson(res, 200, result);
      }

      if (req.method === "POST" && urlPath === "/api/run-tests") {
        const suite = await runAllTestcases(REPO_ROOT);
        return sendJson(res, 200, suite);
      }

      return sendJson(res, 404, { error: "Unknown API route" });
    } catch (err) {
      return sendJson(res, 500, {
        error: err instanceof Error ? err.message : "Compiler bridge error",
      });
    }
  });
}

function minisqlCompilerBridgePlugin() {
  return {
    name: "minisql-compiler-bridge",
    configureServer(server) {
      attachCompilerMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachCompilerMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), minisqlCompilerBridgePlugin()],
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
  },
});
