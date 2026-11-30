package minisql.error;

import java.io.PrintStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Collects compiler diagnostics across phases and supports phase-gated reporting
 * so errors in an earlier phase do not cascade into false later-phase errors.
 */
public class ErrorReporter {

    private final List<CompilerError> errors = new ArrayList<>();

    public void report(ErrorPhase phase, String message, int line, int column) {
        errors.add(new CompilerError(phase, message, line, column));
    }

    public void reportLexical(String message, int line, int column) {
        report(ErrorPhase.LEXICAL, message, line, column);
    }

    public void reportSyntax(String message, int line, int column) {
        report(ErrorPhase.SYNTAX, message, line, column);
    }

    public void reportSemantic(String message, int line, int column) {
        report(ErrorPhase.SEMANTIC, message, line, column);
    }

    public boolean hasErrors(ErrorPhase phase) {
        for (CompilerError error : errors) {
            if (error.getPhase() == phase) {
                return true;
            }
        }
        return false;
    }

    /**
     * Returns true if lexical or syntax errors have been recorded, indicating
     * semantic analysis should be skipped to prevent cascading false diagnostics.
     */
    public boolean hasFrontendErrors() {
        return hasErrors(ErrorPhase.LEXICAL) || hasErrors(ErrorPhase.SYNTAX);
    }

    public boolean hasAnyErrors() {
        return !errors.isEmpty();
    }

    public int getErrorCount() {
        return errors.size();
    }

    public List<CompilerError> getErrors() {
        return Collections.unmodifiableList(errors);
    }

    public List<CompilerError> getErrors(ErrorPhase phase) {
        List<CompilerError> filtered = new ArrayList<>();
        for (CompilerError error : errors) {
            if (error.getPhase() == phase) {
                filtered.add(error);
            }
        }
        return Collections.unmodifiableList(filtered);
    }

    public void clear() {
        errors.clear();
    }

    public String formatAll() {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < errors.size(); i++) {
            if (i > 0) {
                sb.append(System.lineSeparator());
            }
            sb.append(errors.get(i).format());
        }
        return sb.toString();
    }

    public void printAll(PrintStream out) {
        for (CompilerError error : errors) {
            out.println(error.format());
        }
    }

    public void printAll() {
        printAll(System.out);
    }
}
