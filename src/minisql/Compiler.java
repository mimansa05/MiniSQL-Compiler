package minisql;

import java.util.Collections;
import java.util.List;
import minisql.ast.Program;
import minisql.error.CompilerError;
import minisql.error.ErrorPhase;
import minisql.error.ErrorReporter;
import minisql.intermediate.TACGenerator;
import minisql.intermediate.TACInstruction;
import minisql.lexer.Lexer;
import minisql.lexer.Token;
import minisql.lexer.TokenType;
import minisql.optimization.CodeOptimizer;
import minisql.parser.AstPrinter;
import minisql.parser.Parser;
import minisql.semantic.SemanticAnalyzer;
import minisql.semantic.ValidatedProgram;
import minisql.symboltable.SymbolTable;
import minisql.target.TargetCodeGenerator;

/**
 * Runs the six compiler phases in order and collects every intermediate result.
 *
 * <p>Phase gating: if a phase reports errors, later phases are not run, so an error is
 * always reported by the phase that actually found it (a lexical error never shows up
 * as a confusing syntax or semantic error).
 */
public final class Compiler {

    /** Everything produced by one compilation. Fields are null for phases that did not run. */
    public static final class Result {
        public final String source;
        public final ErrorReporter errors;
        public List<Token> tokens;
        public Program ast;
        public SymbolTable symbolTable;
        public List<TACInstruction> tac;
        public List<TACInstruction> optimizedTac;
        public List<String> optimizationLog = Collections.emptyList();
        public List<String> targetCode;

        Result(String source, ErrorReporter errors) {
            this.source = source;
            this.errors = errors;
        }

        public boolean succeeded() {
            return !errors.hasAnyErrors() && targetCode != null;
        }

        /** The phase whose errors stopped compilation, or null if it succeeded. */
        public ErrorPhase failedPhase() {
            for (ErrorPhase phase : ErrorPhase.values()) {
                if (errors.hasErrors(phase)) {
                    return phase;
                }
            }
            return null;
        }

        /** Full multi-phase report, as printed by {@code Main}. */
        public String formatReport() {
            StringBuilder sb = new StringBuilder();
            String nl = System.lineSeparator();

            if (tokens != null) {
                section(sb, "PHASE 1: LEXICAL ANALYSIS - TOKENS (" + tokens.size() + ")");
                sb.append(String.format("  %-9s %-20s %s%n", "LINE:COL", "TYPE", "LEXEME"));
                for (Token t : tokens) {
                    String lexeme = t.getType() == TokenType.EOF ? "<end of input>" : t.getValue();
                    sb.append(String.format("  %-9s %-20s %s%n",
                            t.getLine() + ":" + t.getColumn(), t.getType(), lexeme));
                }
            }
            if (ast != null) {
                section(sb, "PHASE 2: SYNTAX ANALYSIS - ABSTRACT SYNTAX TREE");
                indent(sb, AstPrinter.print(ast));
            }
            if (symbolTable != null && failedPhase() == null) {
                section(sb, "PHASE 3: SEMANTIC ANALYSIS - PASSED. SYMBOL TABLE");
                indent(sb, symbolTable.formatTable());
            }
            if (tac != null) {
                section(sb, "PHASE 4: INTERMEDIATE CODE (THREE-ADDRESS CODE)");
                numbered(sb, tac);
            }
            if (optimizedTac != null) {
                section(sb, "PHASE 5: OPTIMIZED TAC (" + tac.size() + " -> " + optimizedTac.size()
                        + " instructions)");
                numbered(sb, optimizedTac);
                sb.append(nl).append("  Optimizations applied:").append(nl);
                if (optimizationLog.isEmpty()) {
                    sb.append("    (none - no constant expressions, copies or dead code found)").append(nl);
                }
                for (String entry : optimizationLog) {
                    sb.append("    - ").append(entry).append(nl);
                }
            }
            if (targetCode != null) {
                section(sb, "PHASE 6: TARGET CODE (STACK MACHINE)");
                for (int i = 0; i < targetCode.size(); i++) {
                    sb.append(String.format("  %3d  %s%n", i + 1, targetCode.get(i)));
                }
            }

            ErrorPhase failed = failedPhase();
            if (failed != null) {
                section(sb, "ERRORS");
                for (CompilerError e : errors.getErrors()) {
                    sb.append("  ").append(e.format()).append(nl);
                }
                sb.append(nl).append("Compilation FAILED during ")
                        .append(failed.name().toLowerCase(java.util.Locale.ROOT))
                        .append(" analysis (").append(errors.getErrorCount()).append(" error(s)).").append(nl);
            } else {
                sb.append(nl).append("Compilation SUCCEEDED.").append(nl);
            }
            return sb.toString();
        }

        private static void section(StringBuilder sb, String title) {
            String nl = System.lineSeparator();
            sb.append(nl).append("=== ").append(title).append(" ===").append(nl);
        }

        private static void indent(StringBuilder sb, String block) {
            for (String line : block.split("\\R")) {
                sb.append("  ").append(line).append(System.lineSeparator());
            }
        }

        private static void numbered(StringBuilder sb, List<TACInstruction> code) {
            for (int i = 0; i < code.size(); i++) {
                sb.append(String.format("  %3d  %s%n", i + 1, code.get(i)));
            }
        }
    }

    public Result compile(String source) {
        Result r = new Result(source, new ErrorReporter());

        // Phase 1: lexical analysis
        r.tokens = new Lexer(source, r.errors).scanTokens();
        if (r.errors.hasErrors(ErrorPhase.LEXICAL)) {
            return r;
        }

        // Phase 2: syntax analysis
        Program program = new Parser(r.tokens, r.errors).parse();
        if (r.errors.hasErrors(ErrorPhase.SYNTAX)) {
            return r;
        }
        r.ast = program;

        // Phase 3: semantic analysis + symbol table
        r.symbolTable = new SymbolTable();
        ValidatedProgram validated = new SemanticAnalyzer(r.symbolTable, r.errors).analyze(program);
        if (!validated.isValid()) {
            return r;
        }

        // Phase 4: intermediate code
        r.tac = new TACGenerator().generate(validated);

        // Phase 5: optimization
        CodeOptimizer optimizer = new CodeOptimizer();
        r.optimizedTac = optimizer.optimize(r.tac);
        r.optimizationLog = optimizer.getAppliedOptimizations();

        // Phase 6: target code
        r.targetCode = new TargetCodeGenerator().generate(r.optimizedTac);
        return r;
    }
}
