import React, { useCallback, useEffect, useState } from "react";
import { compileSource, fetchHealth, fetchTestcases, runTestSuite } from "./api/compilerApi";
import { Sidebar } from "./components/Sidebar";
import { HeroBanner } from "./components/HeroBanner";
import { DashboardView } from "./components/DashboardView";
import { SqlStudioView } from "./components/SqlStudioView";
import { SIMULATION_STATEMENTS } from "./components/CompilerSimulator";
import {
  LanguageSpecView,
  LexerView,
  OptimizerView,
  ParserAstView,
  SemanticView,
  TargetCodeView,
  TestSuiteView,
} from "./components/PhaseViews";

const INITIAL_SQL = SIMULATION_STATEMENTS[0].sql;

/** Root MiniSQL Studio application orchestrating live Java compilation and views. */
export default function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [health, setHealth] = useState(null);
  const [testcases, setTestcases] = useState([]);
  const [activePresetId, setActivePresetId] = useState("V6");
  const [source, setSource] = useState(INITIAL_SQL);
  const [compiled, setCompiled] = useState(null);
  const [compiling, setCompiling] = useState(false);
  const [suiteSummary, setSuiteSummary] = useState(null);
  const [runningTests, setRunningTests] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [apiError, setApiError] = useState("");
  const [simTriggerCount, setSimTriggerCount] = useState(0);

  const handleCompile = useCallback(async (sqlText) => {
    setCompiling(true);
    setApiError("");
    try {
      const res = await compileSource(sqlText);
      setCompiled(res);
      return res;
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to compile MiniSQL");
      return null;
    } finally {
      setCompiling(false);
    }
  }, []);

  const handleRunAllTests = useCallback(async () => {
    setRunningTests(true);
    setApiError("");
    try {
      const suite = await runTestSuite();
      setSuiteSummary(suite);
      setActivePage("tests");
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to run test suite");
    } finally {
      setRunningTests(false);
    }
  }, []);

  const handleStartSimulation = useCallback(() => {
    setActivePage("dashboard");
    setSimTriggerCount((c) => c + 1);
    setTimeout(() => {
      document.getElementById("compiler-simulator")?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const [healthRes, tcRes] = await Promise.all([fetchHealth(), fetchTestcases()]);
        if (cancelled) return;
        setHealth(healthRes);
        const list = tcRes.testcases || [];
        setTestcases(list);

        const initialCompiled = await compileSource(INITIAL_SQL);
        if (!cancelled) setCompiled(initialCompiled);

        const suite = await runTestSuite();
        if (!cancelled) setSuiteSummary(suite);
      } catch (err) {
        if (!cancelled) {
          setApiError(err instanceof Error ? err.message : "Failed to initialize frontend bridge");
        }
      }
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSelectPreset = async (tc) => {
    setActivePresetId(tc.id);
    setSource(tc.source);
    await handleCompile(tc.source);
  };

  const handleLoadTestInStudio = async (testRow) => {
    const matched = testcases.find((t) => t.id === testRow.id);
    if (matched) {
      setActivePresetId(matched.id);
      setSource(matched.source);
      setCompiled(testRow.compiled);
      setActivePage("studio");
    }
  };

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        compiled={compiled}
        suiteSummary={suiteSummary}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <main className="main-content">
        <HeroBanner
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onNavigate={setActivePage}
          onRunAllTests={handleRunAllTests}
          runningTests={runningTests}
          onStartSimulation={handleStartSimulation}
          compiled={compiled}
          health={health}
          onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
        />

        {apiError && (
          <div
            style={{
              background: "#FEF2F2",
              border: "1px solid #FECACA",
              color: "#991B1B",
              padding: "10px 14px",
              borderRadius: "14px",
              fontSize: "13px",
            }}
          >
            {apiError}
          </div>
        )}

        {activePage === "dashboard" && (
          <DashboardView
            source={source}
            onChangeSource={setSource}
            onCompile={handleCompile}
            compiled={compiled}
            compiling={compiling}
            onNavigate={setActivePage}
            searchQuery={searchQuery}
            simTriggerCount={simTriggerCount}
          />
        )}

        {activePage === "studio" && (
          <SqlStudioView
            source={source}
            onChangeSource={setSource}
            onCompile={handleCompile}
            compiling={compiling}
            compiled={compiled}
            testcases={testcases}
            onSelectPreset={handleSelectPreset}
            activePresetId={activePresetId}
          />
        )}

        {activePage === "lexer" && <LexerView compiled={compiled} searchQuery={searchQuery} />}
        {activePage === "parser" && <ParserAstView compiled={compiled} />}
        {activePage === "semantic" && <SemanticView compiled={compiled} />}
        {activePage === "optimizer" && <OptimizerView compiled={compiled} />}
        {activePage === "target" && <TargetCodeView compiled={compiled} />}
        {activePage === "tests" && (
          <TestSuiteView
            suiteSummary={suiteSummary}
            runningTests={runningTests}
            onRunAllTests={handleRunAllTests}
            onLoadTestInStudio={handleLoadTestInStudio}
          />
        )}
        {activePage === "spec" && <LanguageSpecView />}
      </main>
    </div>
  );
}
