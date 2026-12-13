import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const KEYWORD_TOKENS = new Set([
  "CREATE",
  "TABLE",
  "INSERT",
  "INTO",
  "VALUES",
  "SELECT",
  "FROM",
  "WHERE",
  "UPDATE",
  "SET",
  "DELETE",
  "INT",
  "FLOAT",
  "CHAR",
  "TEXT",
  "BOOLEAN",
  "PRIMARY",
  "KEY",
  "NOT",
  "NULL",
]);

const LITERAL_TOKENS = new Set([
  "INTEGER_LITERAL",
  "FLOAT_LITERAL",
  "STRING_LITERAL",
  "TRUE",
  "FALSE",
]);

const OPERATOR_TOKENS = new Set([
  "PLUS",
  "MINUS",
  "MULTIPLY",
  "DIVIDE",
  "EQUAL",
  "NOT_EQUAL",
  "LESS_THAN",
  "LESS_THAN_EQUAL",
  "GREATER_THAN",
  "GREATER_THAN_EQUAL",
]);

const SEPARATOR_TOKENS = new Set([
  "LEFT_PAREN",
  "RIGHT_PAREN",
  "COMMA",
  "SEMICOLON",
  "DOT",
]);

/** Categorizes a lexer TokenType into high-level UI groups. */
export function categorizeToken(type) {
  if (type === "EOF") return "eof";
  if (KEYWORD_TOKENS.has(type)) return "keyword";
  if (type === "IDENTIFIER") return "identifier";
  if (LITERAL_TOKENS.has(type)) return "literal";
  if (OPERATOR_TOKENS.has(type)) return "operator";
  if (SEPARATOR_TOKENS.has(type)) return "separator";
  return "other";
}

/** Builds an indented AST tree from AstPrinter lines. */
function buildAstTree(lines) {
  const root = { id: "ast-root", label: "Root", depth: -1, children: [] };
  const stack = [root];

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return;
    const leadingSpaces = rawLine.length - rawLine.trimStart().length;
    const depth = Math.floor(leadingSpaces / 2);

    while (stack.length > 1 && stack[stack.length - 1].depth >= depth) {
      stack.pop();
    }

    const node = {
      id: `ast-${index}`,
      label: trimmed,
      depth,
      children: [],
    };
    stack[stack.length - 1].children.push(node);
    stack.push(node);
  });

  return root.children;
}

/** Classifies an optimization log string for UI filtering and badges. */
function parseOptimizationEntry(raw) {
  const colonIdx = raw.indexOf(":");
  if (colonIdx === -1) {
    return { raw, kind: "Optimization", detail: raw };
  }
  return {
    raw,
    kind: raw.slice(0, colonIdx).trim(),
    detail: raw.slice(colonIdx + 1).trim(),
  };
}

/** Parses Compiler.Result.formatReport() output into structured JSON. */
export function parseCompilerOutput(rawReport, source = "") {
  const lines = rawReport.replace(/\r\n/g, "\n").split("\n");

  const result = {
    succeeded: false,
    failedPhase: null,
    sourceLines: source ? source.replace(/\r\n/g, "\n").split("\n") : [],
    tokens: [],
    tokenBreakdown: {
      keyword: 0,
      identifier: 0,
      literal: 0,
      operator: 0,
      separator: 0,
      eof: 0,
      other: 0,
    },
    astLines: [],
    astTree: [],
    symbolTable: [],
    tac: [],
    optimizedTac: [],
    optimizationLog: [],
    targetCode: [],
    errors: [],
    phasesReached: [],
    rawReport,
  };

  let section = null;
  let inOptimizationLog = false;

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith("=== ") && trimmed.endsWith(" ===")) {
      inOptimizationLog = false;
      if (trimmed.includes("PHASE 1: LEXICAL ANALYSIS")) {
        section = "PHASE1";
        result.phasesReached.push(1);
      } else if (trimmed.includes("PHASE 2: SYNTAX ANALYSIS")) {
        section = "PHASE2";
        result.phasesReached.push(2);
      } else if (trimmed.includes("PHASE 3: SEMANTIC ANALYSIS")) {
        section = "PHASE3";
        result.phasesReached.push(3);
      } else if (trimmed.includes("PHASE 4: INTERMEDIATE CODE")) {
        section = "PHASE4";
        result.phasesReached.push(4);
      } else if (trimmed.includes("PHASE 5: OPTIMIZED TAC")) {
        section = "PHASE5";
        result.phasesReached.push(5);
      } else if (trimmed.includes("PHASE 6: TARGET CODE")) {
        section = "PHASE6";
        result.phasesReached.push(6);
      } else if (trimmed === "=== ERRORS ===") {
        section = "ERRORS";
      } else if (trimmed === "=== SOURCE ===") {
        section = "SOURCE";
      } else {
        section = null;
      }
      continue;
    }

    if (trimmed === "Compilation SUCCEEDED.") {
      result.succeeded = true;
      continue;
    }

    const failMatch = trimmed.match(/^Compilation FAILED during (\w+) analysis/);
    if (failMatch) {
      result.succeeded = false;
      result.failedPhase = failMatch[1].toUpperCase();
      continue;
    }

    if (!trimmed) continue;

    switch (section) {
      case "PHASE1": {
        if (trimmed.startsWith("LINE:COL")) break;
        const m = line.match(/^\s+(\d+):(\d+)\s+([A-Z_]+)\s+(.*)$/);
        if (m) {
          const type = m[3];
          const category = categorizeToken(type);
          result.tokens.push({
            line: Number(m[1]),
            column: Number(m[2]),
            type,
            lexeme: m[4],
            category,
          });
          result.tokenBreakdown[category] = (result.tokenBreakdown[category] || 0) + 1;
        }
        break;
      }

      case "PHASE2": {
        // Strip the 2-space indent added by Compiler.Result.indent()
        result.astLines.push(line.startsWith("  ") ? line.slice(2) : line);
        break;
      }

      case "PHASE3": {
        if (trimmed.startsWith("+") || !trimmed.startsWith("|")) break;
        if (trimmed.includes("(empty symbol table)")) break;
        const cells = trimmed
          .split("|")
          .slice(1, -1)
          .map((c) => c.trim());
        if (cells.length === 5 && cells[0] !== "Table") {
          result.symbolTable.push({
            table: cells[0],
            column: cells[1],
            type: cells[2],
            position: Number(cells[3]),
            scope: cells[4],
          });
        }
        break;
      }

      case "PHASE4": {
        const m = line.match(/^\s+(\d+)\s{2,}(.+)$/);
        if (m) {
          result.tac.push({ line: Number(m[1]), instruction: m[2].trim() });
        }
        break;
      }

      case "PHASE5": {
        if (trimmed === "Optimizations applied:") {
          inOptimizationLog = true;
          break;
        }
        if (inOptimizationLog) {
          if (trimmed.startsWith("- ")) {
            result.optimizationLog.push(parseOptimizationEntry(trimmed.slice(2).trim()));
          }
          break;
        }
        const m = line.match(/^\s+(\d+)\s{2,}(.+)$/);
        if (m) {
          result.optimizedTac.push({ line: Number(m[1]), instruction: m[2].trim() });
        }
        break;
      }

      case "PHASE6": {
        const m = line.match(/^\s+(\d+)\s{2,}(.+)$/);
        if (m) {
          const raw = m[2].trim();
          const spaceIdx = raw.indexOf(" ");
          result.targetCode.push({
            line: Number(m[1]),
            opcode: spaceIdx === -1 ? raw : raw.slice(0, spaceIdx),
            operands: spaceIdx === -1 ? "" : raw.slice(spaceIdx + 1).trim(),
            raw,
          });
        }
        break;
      }

      case "ERRORS": {
        const m = trimmed.match(
          /^(Lexical|Syntax|Semantic)\s+error:\s+(.+?)\s+at line (\d+),\s+column (\d+)\.?$/i
        );
        if (m) {
          result.errors.push({
            phase: m[1].toUpperCase(),
            message: m[2],
            line: Number(m[3]),
            column: Number(m[4]),
            raw: trimmed,
          });
        } else {
          result.errors.push({
            phase: result.failedPhase || "COMPILER",
            message: trimmed,
            line: null,
            column: null,
            raw: trimmed,
          });
        }
        break;
      }

      default:
        break;
    }
  }

  result.astTree = buildAstTree(result.astLines);
  return result;
}

/** Runs the untouched Java backend (`minisql.Main`) on a source string via a temp file. */
export async function compileWithJavaBackend(repoRoot, source) {
  const outDir = path.join(repoRoot, "out");
  const tempFile = path.join(
    os.tmpdir(),
    `minisql-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.sql`
  );

  await fs.writeFile(tempFile, source, "utf8");
  const started = performance.now();

  try {
    let stdout = "";
    let stderr = "";
    let exitCode = 0;

    try {
      const execRes = await execFileAsync("java", ["-cp", outDir, "minisql.Main", tempFile], {
        cwd: repoRoot,
        maxBuffer: 4 * 1024 * 1024,
        windowsHide: true,
      });
      stdout = execRes.stdout || "";
      stderr = execRes.stderr || "";
    } catch (err) {
      // minisql.Main exits with code 1 when compilation errors occur; stdout still holds full report
      stdout = err.stdout || "";
      stderr = err.stderr || "";
      exitCode = typeof err.code === "number" ? err.code : 1;
      if (!stdout && stderr) {
        throw new Error(stderr.trim());
      }
    }

    const durationMs = Math.round((performance.now() - started) * 10) / 10;
    const parsed = parseCompilerOutput(stdout, source);
    return {
      ...parsed,
      exitCode,
      stderr: stderr.trim(),
      durationMs,
    };
  } finally {
    await fs.unlink(tempFile).catch(() => {});
  }
}

/** Loads all .sql testcases from testcases/valid and testcases/invalid without altering them. */
export async function loadTestcases(repoRoot) {
  const groups = ["valid", "invalid"];
  const cases = [];

  for (const folder of groups) {
    const dir = path.join(repoRoot, "testcases", folder);
    let files = [];
    try {
      files = (await fs.readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
    } catch {
      continue;
    }

    for (const fileName of files) {
      const fullPath = path.join(dir, fileName);
      const source = await fs.readFile(fullPath, "utf8");
      const meta = {
        id: fileName.toUpperCase(),
        fileName,
        folder,
        description: "",
        expected: folder === "valid" ? "VALID" : "ERROR",
        expectedErrors: [],
        source,
      };

      for (const rawLine of source.split(/\r?\n/)) {
        const trimmed = rawLine.trim();
        if (!trimmed.startsWith("--")) continue;
        const body = trimmed.slice(2).trim();
        if (body.startsWith("TEST:")) meta.id = body.slice(5).trim();
        else if (body.startsWith("DESCRIPTION:")) meta.description = body.slice(12).trim();
        else if (body.startsWith("EXPECT-ERROR:")) meta.expectedErrors.push(body.slice(13).trim());
        else if (body.startsWith("EXPECT:")) meta.expected = body.slice(7).trim().toUpperCase();
      }

      cases.push(meta);
    }
  }

  return cases;
}

/** Runs every testcase live through the Java compiler and verifies expectations. */
export async function runAllTestcases(repoRoot) {
  const testcases = await loadTestcases(repoRoot);
  const results = [];

  for (const tc of testcases) {
    const compiled = await compileWithJavaBackend(repoRoot, tc.source);
    const actual = compiled.failedPhase || (compiled.succeeded ? "VALID" : "ERROR");
    const problems = [];

    if (tc.expected !== actual) {
      problems.push(`Expected ${tc.expected} but got ${actual}`);
    }
    if (tc.expected === "VALID" && compiled.targetCode.length === 0) {
      problems.push("No target code was generated");
    }
    for (const expectedErr of tc.expectedErrors) {
      const matched = compiled.errors.some((e) => e.raw.includes(expectedErr));
      if (!matched) {
        problems.push(`Missing expected error: ${expectedErr}`);
      }
    }

    results.push({
      id: tc.id,
      fileName: tc.fileName,
      folder: tc.folder,
      description: tc.description,
      expected: tc.expected,
      actual,
      passed: problems.length === 0,
      problems,
      durationMs: compiled.durationMs,
      tokenCount: compiled.tokens.length,
      symbolCount: compiled.symbolTable.length,
      tacCount: compiled.tac.length,
      optimizedTacCount: compiled.optimizedTac.length,
      optimizationCount: compiled.optimizationLog.length,
      targetCount: compiled.targetCode.length,
      errorCount: compiled.errors.length,
      compiled,
    });
  }

  const passedCount = results.filter((r) => r.passed).length;
  return {
    total: results.length,
    passed: passedCount,
    failed: results.length - passedCount,
    results,
  };
}
