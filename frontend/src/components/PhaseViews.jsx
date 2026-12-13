import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Play,
  ArrowRight,
  Layers,
  Cpu,
  Table2,
  Sparkles,
} from "lucide-react";

const CATEGORY_PILLS = {
  keyword: "pill-amber",
  identifier: "pill-sky",
  literal: "pill-violet",
  operator: "pill-rose",
  separator: "pill-slate",
  eof: "pill-green",
};

/** Recursive collapsible AST node tree item. */
export function AstTreeBranch({ node }) {
  const [open, setOpen] = useState(true);
  const hasChildren = node.children && node.children.length > 0;

  return (
    <div>
      <div
        className="ast-node-row"
        style={{ paddingLeft: `${node.depth * 18 + 6}px`, cursor: hasChildren ? "pointer" : "default" }}
        onClick={() => hasChildren && setOpen((v) => !v)}
      >
        {hasChildren ? (
          open ? (
            <ChevronDown size={14} color="#475569" />
          ) : (
            <ChevronRight size={14} color="#475569" />
          )
        ) : (
          <span style={{ width: 14, display: "inline-block", textAlign: "center", color: "#94A3B8" }}>•</span>
        )}
        <span style={{ fontWeight: hasChildren ? 700 : 500, color: hasChildren ? "#0F1B2D" : "#334155" }}>
          {node.label}
        </span>
      </div>
      {hasChildren && open && node.children.map((child) => <AstTreeBranch key={child.id} node={child} />)}
    </div>
  );
}

/** Phase 1: Filterable Lexer Token Stream Inspector. */
export function LexerView({ compiled, searchQuery }) {
  const [categoryFilter, setCategoryFilter] = useState("all");

  const tokens = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (compiled?.tokens || []).filter((t) => {
      if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
      if (!q) return true;
      return t.type.toLowerCase().includes(q) || t.lexeme.toLowerCase().includes(q);
    });
  }, [compiled, categoryFilter, searchQuery]);

  return (
    <div className="bento-card" style={{ gap: "14px" }}>
      <div className="card-header" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="card-title">Phase 1: Lexical Analysis — Token Stream</h2>
          <div className="card-subtitle">
            {compiled?.tokens?.length || 0} tokens produced by minisql.lexer.Lexer
          </div>
        </div>
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
          {["all", "keyword", "identifier", "literal", "operator", "separator"].map((cat) => (
            <button
              key={cat}
              type="button"
              className={`preset-chip ${categoryFilter === cat ? "active" : ""}`}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <table className="clean-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Line : Col</th>
            <th>Token Type</th>
            <th>Lexeme</th>
            <th>Category</th>
          </tr>
        </thead>
        <tbody>
          {tokens.map((tok, idx) => (
            <tr key={`${tok.line}-${tok.column}-${idx}`}>
              <td style={{ color: "var(--text-muted)" }}>{idx + 1}</td>
              <td style={{ fontFamily: "var(--font-mono)" }}>
                {tok.line}:{tok.column}
              </td>
              <td style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>{tok.type}</td>
              <td style={{ fontFamily: "var(--font-mono)" }}>{tok.lexeme}</td>
              <td>
                <span className={`pill ${CATEGORY_PILLS[tok.category] || "pill-slate"}`}>
                  {tok.category}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Phase 2: Syntax Analysis & Interactive AST Tree. */
export function ParserAstView({ compiled }) {
  return (
    <div className="bento-card" style={{ gap: "14px" }}>
      <div className="card-header" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="card-title">Phase 2: Syntax Analysis — Abstract Syntax Tree</h2>
          <div className="card-subtitle">
            Recursive-descent parse tree from minisql.parser.Parser ({compiled?.astLines?.length || 0} nodes)
          </div>
        </div>
        <span className={`pill ${compiled?.astTree?.length ? "pill-green" : "pill-rose"}`}>
          {compiled?.astTree?.length ? "AST Built" : "Halted"}
        </span>
      </div>

      <div className="mono-block">
        {compiled?.astTree?.length > 0 ? (
          compiled.astTree.map((node) => <AstTreeBranch key={node.id} node={node} />)
        ) : (
          <div style={{ color: "var(--text-muted)" }}>
            No AST available for this input. Check lexical or syntax errors in SQL Studio.
          </div>
        )}
      </div>
    </div>
  );
}

/** Phase 3: Semantic Analysis & Schema Cards + Symbol Table. */
export function SemanticView({ compiled }) {
  const groupedTables = useMemo(() => {
    const map = new Map();
    for (const row of compiled?.symbolTable || []) {
      if (!map.has(row.table)) map.set(row.table, []);
      map.get(row.table).push(row);
    }
    return Array.from(map.entries());
  }, [compiled]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {groupedTables.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
            gap: "14px",
          }}
        >
          {groupedTables.map(([tableName, cols]) => (
            <div key={tableName} className="bento-card" style={{ background: "#FBFDFF" }}>
              <div className="card-header">
                <div className="card-title-group">
                  <div className="card-title-icon">
                    <Table2 size={15} />
                  </div>
                  <div>
                    <h3 className="card-title">{tableName}</h3>
                    <div className="card-subtitle">{cols.length} declared columns</div>
                  </div>
                </div>
                <span className="pill pill-sky">Table</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                {cols.map((col) => (
                  <div
                    key={col.column}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "6px 10px",
                      background: "#F1F6FB",
                      borderRadius: "10px",
                      fontSize: "12.5px",
                    }}
                  >
                    <span style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>
                      {col.position}. {col.column}
                    </span>
                    <span className="pill pill-green">{col.type}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="bento-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Phase 3: Full Symbol Table</h2>
            <div className="card-subtitle">Verified by minisql.semantic.SemanticAnalyzer</div>
          </div>
          <span className={`pill ${compiled?.failedPhase ? "pill-rose" : "pill-green"}`}>
            {compiled?.failedPhase ? `Stopped at ${compiled.failedPhase}` : "Semantic Passed"}
          </span>
        </div>

        <table className="clean-table">
          <thead>
            <tr>
              <th>Table</th>
              <th>Column</th>
              <th>Type</th>
              <th>Position</th>
              <th>Scope</th>
            </tr>
          </thead>
          <tbody>
            {(compiled?.symbolTable || []).map((row, idx) => (
              <tr key={idx}>
                <td style={{ fontWeight: 600 }}>{row.table}</td>
                <td style={{ fontFamily: "var(--font-mono)" }}>{row.column}</td>
                <td>
                  <span className="pill pill-sky">{row.type}</span>
                </td>
                <td>{row.position}</td>
                <td>{row.scope}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Phase 4 & 5: Side-by-side TAC vs Optimized TAC + Optimization Log. */
export function OptimizerView({ compiled }) {
  const rawTac = compiled?.tac || [];
  const optTac = compiled?.optimizedTac || [];
  const log = compiled?.optimizationLog || [];
  const optInstructionsSet = new Set(optTac.map((i) => i.instruction));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div className="studio-split">
        <div className="bento-card">
          <div className="card-header">
            <div className="card-title-group">
              <div className="card-title-icon">
                <Layers size={15} />
              </div>
              <div>
                <h2 className="card-title">Phase 4: Raw Three-Address Code</h2>
                <div className="card-subtitle">{rawTac.length} instructions from TACGenerator</div>
              </div>
            </div>
          </div>
          <div className="mono-block">
            {rawTac.length > 0 ? (
              rawTac.map((row) => {
                const removedOrChanged = !optInstructionsSet.has(row.instruction);
                return (
                  <div
                    key={row.line}
                    className="code-line-row"
                    style={{
                      background: removedOrChanged ? "#FEF2F2" : "transparent",
                      color: removedOrChanged ? "#991B1B" : "inherit",
                    }}
                  >
                    <span className="code-line-num">{row.line}</span>
                    <span>{row.instruction}</span>
                  </div>
                );
              })
            ) : (
              <span style={{ color: "var(--text-muted)" }}>No TAC available.</span>
            )}
          </div>
        </div>

        <div className="bento-card">
          <div className="card-header">
            <div className="card-title-group">
              <div className="card-title-icon" style={{ background: "#DCF4E7", color: "#157F4B" }}>
                <Sparkles size={15} />
              </div>
              <div>
                <h2 className="card-title">Phase 5: Optimized TAC</h2>
                <div className="card-subtitle">
                  {rawTac.length} → {optTac.length} instructions ({log.length} passes)
                </div>
              </div>
            </div>
            <span className="pill pill-green">
              -{Math.max(0, rawTac.length - optTac.length)} instr
            </span>
          </div>
          <div className="mono-block">
            {optTac.length > 0 ? (
              optTac.map((row) => (
                <div key={row.line} className="code-line-row">
                  <span className="code-line-num">{row.line}</span>
                  <span>{row.instruction}</span>
                </div>
              ))
            ) : (
              <span style={{ color: "var(--text-muted)" }}>No optimized TAC available.</span>
            )}
          </div>
        </div>
      </div>

      <div className="bento-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Applied Optimization Passes</h2>
            <div className="card-subtitle">Constant folding, propagation, algebraic simplification, DCE</div>
          </div>
        </div>
        {log.length > 0 ? (
          <div className="insight-list">
            {log.map((entry, idx) => (
              <div key={idx} className="insight-row" style={{ background: "#F8FBFE" }}>
                <span className="pill pill-sky">{entry.kind}</span>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: "12.5px" }}>
                  {entry.detail}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ color: "var(--text-muted)", fontSize: "13px" }}>
            No optimizations were triggered for the active program. Try preset <strong>V6</strong> to see all
            five optimizer techniques in action.
          </div>
        )}
      </div>
    </div>
  );
}

/** Phase 6: Stack-Machine Target Code + Interactive Step Tracer. */
export function TargetCodeView({ compiled }) {
  const ops = compiled?.targetCode || [];
  const [cursor, setCursor] = useState(0);
  const clampedCursor = Math.min(cursor, Math.max(ops.length - 1, 0));

  return (
    <div className="studio-split">
      <div className="bento-card">
        <div className="card-header">
          <div className="card-title-group">
            <div className="card-title-icon">
              <Cpu size={15} />
            </div>
            <div>
              <h2 className="card-title">Phase 6: Target Stack-Machine Code</h2>
              <div className="card-subtitle">{ops.length} instructions emitted</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: "6px" }}>
            <button
              type="button"
              className="soft-btn"
              onClick={() => setCursor((c) => Math.max(0, c - 1))}
              disabled={clampedCursor <= 0}
            >
              Prev
            </button>
            <button
              type="button"
              className="soft-btn"
              onClick={() => setCursor((c) => Math.min(ops.length - 1, c + 1))}
              disabled={clampedCursor >= ops.length - 1}
            >
              Step Next
            </button>
          </div>
        </div>

        <div className="mono-block">
          {ops.length > 0 ? (
            ops.map((op, idx) => (
              <div
                key={op.line}
                className="code-line-row"
                onClick={() => setCursor(idx)}
                style={{
                  cursor: "pointer",
                  background: idx === clampedCursor ? "#DCEFFA" : "transparent",
                }}
              >
                <span className="code-line-num">{op.line}</span>
                <span style={{ fontWeight: 700, color: "#1E40AF", minWidth: 135 }}>{op.opcode}</span>
                <span>{op.operands}</span>
              </div>
            ))
          ) : (
            <span style={{ color: "var(--text-muted)" }}>No target code emitted.</span>
          )}
        </div>
      </div>

      <div className="bento-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Instruction Inspector</h2>
            <div className="card-subtitle">Click any instruction on the left to inspect</div>
          </div>
        </div>

        {ops[clampedCursor] ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ background: "#EBF4FB", padding: "14px", borderRadius: "14px" }}>
              <div style={{ fontSize: "11.5px", color: "var(--text-muted)", fontWeight: 600 }}>
                INSTRUCTION #{ops[clampedCursor].line}
              </div>
              <div
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: "18px",
                  fontWeight: 700,
                  marginTop: "4px",
                }}
              >
                {ops[clampedCursor].raw}
              </div>
            </div>

            <div style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.55 }}>
              <strong>Opcode:</strong> <code>{ops[clampedCursor].opcode}</code>
              <br />
              <strong>Operands:</strong>{" "}
              <code>{ops[clampedCursor].operands || "(implicit stack operands)"}</code>
            </div>
          </div>
        ) : (
          <div style={{ color: "var(--text-muted)" }}>Compile a valid MiniSQL program to inspect target ops.</div>
        )}
      </div>
    </div>
  );
}

/** Live 15-Testcase Runner View (V1-V7 & I1-I8). */
export function TestSuiteView({ suiteSummary, runningTests, onRunAllTests, onLoadTestInStudio }) {
  const results = suiteSummary?.results || [];

  return (
    <div className="bento-card" style={{ gap: "14px" }}>
      <div className="card-header" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="card-title">MiniSQL Verification Suite (V1–V7 & I1–I8)</h2>
          <div className="card-subtitle">
            Runs all 15 testcases directly through the untouched Java compiler
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {suiteSummary && (
            <span className={`pill ${suiteSummary.failed === 0 ? "pill-green" : "pill-rose"}`}>
              {suiteSummary.passed} / {suiteSummary.total} Passed
            </span>
          )}
          <button
            type="button"
            className="primary-btn"
            onClick={onRunAllTests}
            disabled={runningTests}
          >
            <Play size={14} />
            <span>{runningTests ? "Running Suite..." : "Run All 15 Tests"}</span>
          </button>
        </div>
      </div>

      <table className="clean-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>File</th>
            <th>Description</th>
            <th>Expected</th>
            <th>Actual</th>
            <th>TAC → Opt</th>
            <th>Target</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {results.map((r) => (
            <tr key={r.id}>
              <td style={{ fontWeight: 700 }}>{r.id}</td>
              <td style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>{r.fileName}</td>
              <td style={{ maxWidth: 320 }}>{r.description}</td>
              <td>
                <span className="pill pill-slate">{r.expected}</span>
              </td>
              <td>
                <span className={`pill ${r.actual === "VALID" ? "pill-sky" : "pill-amber"}`}>
                  {r.actual}
                </span>
              </td>
              <td style={{ fontFamily: "var(--font-mono)" }}>
                {r.tacCount} → {r.optimizedTacCount}
              </td>
              <td style={{ fontFamily: "var(--font-mono)" }}>{r.targetCount}</td>
              <td>
                {r.passed ? (
                  <span className="pill pill-green" style={{ gap: 4 }}>
                    <CheckCircle2 size={12} /> PASS
                  </span>
                ) : (
                  <span className="pill pill-rose" style={{ gap: 4 }}>
                    <XCircle size={12} /> FAIL
                  </span>
                )}
              </td>
              <td>
                <button
                  type="button"
                  className="view-all-link"
                  onClick={() => onLoadTestInStudio(r)}
                >
                  <span>Inspect</span>
                  <ArrowRight size={13} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Language Specification Quick Reference. */
export function LanguageSpecView() {
  const examples = [
    {
      title: "CREATE TABLE",
      syntax: "CREATE TABLE Students (id INT, name TEXT, gpa FLOAT, active BOOLEAN);",
      note: "Supports INT, FLOAT, TEXT, and BOOLEAN columns.",
    },
    {
      title: "INSERT INTO",
      syntax: "INSERT INTO Students VALUES (1, 'Aman', 8.5, TRUE);",
      note: "Positional values; INT widens automatically to FLOAT.",
    },
    {
      title: "SELECT",
      syntax: "SELECT name, gpa FROM Students WHERE gpa >= 8.0;",
      note: "Supports column projections or * with optional WHERE comparison.",
    },
    {
      title: "UPDATE",
      syntax: "UPDATE Students SET gpa = gpa + 0.5 WHERE id = 1;",
      note: "Requires a WHERE clause; supports arithmetic expressions.",
    },
    {
      title: "DELETE",
      syntax: "DELETE FROM Students WHERE active = FALSE;",
      note: "Requires a WHERE clause; comparisons: = != < <= > >=.",
    },
  ];

  return (
    <div className="bento-card" style={{ gap: "14px" }}>
      <div className="card-header" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="card-title">MiniSQL Language & Compiler Architecture</h2>
          <div className="card-subtitle">
            Source → Lexer → Parser → Semantic Analyzer → TAC → Optimizer → Stack Target Code
          </div>
        </div>
        <span className="pill pill-sky">6 Phases</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "12px" }}>
        {examples.map((ex) => (
          <div
            key={ex.title}
            style={{
              background: "#F7FAFE",
              border: "1px solid var(--border-soft)",
              borderRadius: "14px",
              padding: "14px",
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: "6px" }}>{ex.title}</div>
            <pre className="mono-block" style={{ fontSize: "12px", marginBottom: "8px" }}>
              {ex.syntax}
            </pre>
            <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>{ex.note}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
