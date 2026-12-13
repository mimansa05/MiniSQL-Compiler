import React, { useMemo, useState } from "react";
import {
  Play,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Terminal,
} from "lucide-react";
import { AstTreeBranch } from "./PhaseViews";

const DEMO_SQL = `-- Built-in MiniSQL Demo
CREATE TABLE Students (
    id INT,
    name TEXT,
    marks INT
);

INSERT INTO Students VALUES (1, 'Aman', 90);

SELECT name, marks
FROM Students
WHERE marks > 40 + 40;`;

/** Interactive MiniSQL editor and live 6-phase compiler output workbench. */
export function SqlStudioView({
  source,
  onChangeSource,
  onCompile,
  compiling,
  compiled,
  testcases,
  onSelectPreset,
  activePresetId,
}) {
  const [activeTab, setActiveTab] = useState("tac");
  const [copied, setCopied] = useState(false);

  const lineNumbers = useMemo(() => {
    const count = Math.max(1, source.split(/\r?\n/).length);
    return Array.from({ length: count }, (_, i) => i + 1);
  }, [source]);

  const handleCopyReport = async () => {
    if (!compiled?.rawReport) return;
    await navigator.clipboard.writeText(compiled.rawReport);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      onCompile(source);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* Top Toolbar Card */}
      <div className="quick-bar">
        <div className="quick-bar-left">
          <span className="quick-bar-label">Load Preset:</span>
          <select
            className="select-pill"
            value={activePresetId}
            onChange={(e) => {
              const found = testcases.find((t) => t.id === e.target.value);
              if (found) onSelectPreset(found);
            }}
            aria-label="Choose a testcase preset"
          >
            {testcases.map((tc) => (
              <option key={tc.id} value={tc.id}>
                {tc.id} ({tc.expected}) — {tc.fileName}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="soft-btn"
            onClick={() => onChangeSource(DEMO_SQL)}
          >
            <RotateCcw size={13} />
            <span>Demo SQL</span>
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "11.5px", color: "var(--text-muted)" }}>Ctrl + Enter to compile</span>
          <button
            type="button"
            className="primary-btn"
            onClick={() => onCompile(source)}
            disabled={compiling}
          >
            <Play size={14} />
            <span>{compiling ? "Compiling..." : "Compile MiniSQL"}</span>
          </button>
        </div>
      </div>

      {/* Split Editor + Output */}
      <div className="studio-split">
        {/* Left: Code Editor */}
        <div className="bento-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">MiniSQL Source Editor</h2>
              <div className="card-subtitle">Executed via Java backend (minisql.Main)</div>
            </div>
            <span className={`pill ${compiled?.succeeded ? "pill-green" : "pill-rose"}`}>
              {compiled?.succeeded
                ? `Valid · ${compiled.durationMs} ms`
                : `${compiled?.failedPhase || "Error"} · ${compiled?.errors?.length || 0} issue(s)`}
            </span>
          </div>

          <div className="code-editor-wrap">
            <div className="line-gutter" aria-hidden="true">
              {lineNumbers.map((n) => (
                <div key={n}>{n}</div>
              ))}
            </div>
            <textarea
              className="sql-textarea"
              value={source}
              onChange={(e) => onChangeSource(e.target.value)}
              onKeyDown={handleKeyDown}
              spellCheck={false}
              placeholder="Write CREATE TABLE, INSERT, SELECT, UPDATE, DELETE statements..."
              aria-label="MiniSQL source code editor"
            />
          </div>

          {compiled?.errors?.length > 0 && (
            <div
              style={{
                marginTop: "12px",
                background: "#FEF2F2",
                border: "1px solid #FECACA",
                borderRadius: "14px",
                padding: "10px 12px",
                display: "flex",
                flexDirection: "column",
                gap: "6px",
              }}
            >
              {compiled.errors.map((err, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "8px",
                    fontSize: "12.5px",
                    color: "#991B1B",
                  }}
                >
                  <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{err.raw}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Tabbed Phase Results */}
        <div className="bento-card" style={{ gap: "12px" }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title">Compilation Output</h2>
              <div className="card-subtitle">Inspect each phase generated by Java Compiler</div>
            </div>
            <button type="button" className="soft-btn" onClick={handleCopyReport}>
              {copied ? <Check size={13} color="#15803D" /> : <Copy size={13} />}
              <span>{copied ? "Copied" : "Copy Report"}</span>
            </button>
          </div>

          <div className="tab-strip">
            {[
              { id: "tokens", label: `Tokens (${compiled?.tokens?.length || 0})` },
              { id: "ast", label: `AST (${compiled?.astLines?.length || 0})` },
              { id: "symbols", label: `Symbols (${compiled?.symbolTable?.length || 0})` },
              { id: "tac", label: `TAC & Opt (${compiled?.optimizedTac?.length || 0})` },
              { id: "target", label: `Target (${compiled?.targetCode?.length || 0})` },
              { id: "raw", label: "Raw CLI" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`tab-btn ${activeTab === tab.id ? "active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div style={{ flex: 1, minHeight: "320px", maxHeight: "460px", overflow: "auto" }}>
            {activeTab === "tokens" && (
              <table className="clean-table">
                <thead>
                  <tr>
                    <th>Line:Col</th>
                    <th>Token Type</th>
                    <th>Lexeme</th>
                    <th>Group</th>
                  </tr>
                </thead>
                <tbody>
                  {(compiled?.tokens || []).map((tok, i) => (
                    <tr key={i}>
                      <td style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>
                        {tok.line}:{tok.column}
                      </td>
                      <td style={{ fontFamily: "var(--font-mono)", fontWeight: 600, fontSize: "12px" }}>
                        {tok.type}
                      </td>
                      <td style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>{tok.lexeme}</td>
                      <td>
                        <span className="pill pill-sky">{tok.category}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === "ast" && (
              <div className="mono-block">
                {compiled?.astTree?.length > 0 ? (
                  compiled.astTree.map((node) => <AstTreeBranch key={node.id} node={node} />)
                ) : (
                  <span style={{ color: "var(--text-muted)" }}>
                    AST unavailable (compilation halted before or during syntax analysis).
                  </span>
                )}
              </div>
            )}

            {activeTab === "symbols" && (
              <>
                {compiled?.symbolTable?.length > 0 ? (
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
                      {compiled.symbolTable.map((sym, i) => (
                        <tr key={i}>
                          <td style={{ fontWeight: 600 }}>{sym.table}</td>
                          <td style={{ fontFamily: "var(--font-mono)" }}>{sym.column}</td>
                          <td>
                            <span className="pill pill-sky">{sym.type}</span>
                          </td>
                          <td>{sym.position}</td>
                          <td>{sym.scope}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="mono-block" style={{ color: "var(--text-muted)" }}>
                    No symbol table entries produced.
                  </div>
                )}
              </>
            )}

            {activeTab === "tac" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div className="mono-block">
                  <div style={{ fontWeight: 700, marginBottom: "6px", fontFamily: "var(--font-sans)" }}>
                    Optimized TAC ({compiled?.tac?.length || 0} → {compiled?.optimizedTac?.length || 0})
                  </div>
                  {(compiled?.optimizedTac || []).length > 0 ? (
                    compiled.optimizedTac.map((item) => (
                      <div key={item.line} className="code-line-row">
                        <span className="code-line-num">{item.line}</span>
                        <span>{item.instruction}</span>
                      </div>
                    ))
                  ) : (
                    <span style={{ color: "var(--text-muted)" }}>No TAC generated.</span>
                  )}
                </div>

                {compiled?.optimizationLog?.length > 0 && (
                  <div className="mono-block" style={{ background: "#F2FBF6", borderColor: "#CBEBD9" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        fontFamily: "var(--font-sans)",
                        fontWeight: 700,
                        color: "#157F4B",
                        marginBottom: "6px",
                      }}
                    >
                      <CheckCircle2 size={15} />
                      <span>Optimizations Applied ({compiled.optimizationLog.length})</span>
                    </div>
                    {compiled.optimizationLog.map((opt, idx) => (
                      <div key={idx} style={{ fontSize: "12px", padding: "2px 0" }}>
                        • <strong>{opt.kind}:</strong> {opt.detail}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "target" && (
              <div className="mono-block">
                {(compiled?.targetCode || []).length > 0 ? (
                  compiled.targetCode.map((op) => (
                    <div key={op.line} className="code-line-row">
                      <span className="code-line-num">{op.line}</span>
                      <span style={{ fontWeight: 700, color: "#1D4ED8", minWidth: 120 }}>
                        {op.opcode}
                      </span>
                      <span>{op.operands}</span>
                    </div>
                  ))
                ) : (
                  <span style={{ color: "var(--text-muted)" }}>No target code emitted.</span>
                )}
              </div>
            )}

            {activeTab === "raw" && (
              <pre className="mono-block">
                <Terminal size={13} style={{ marginRight: 6, verticalAlign: "middle" }} />
                {compiled?.rawReport || "No output yet."}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
