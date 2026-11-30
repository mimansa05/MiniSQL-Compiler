package minisql.error;

/**
 * Compiler phases that can produce user-facing diagnostics.
 */
public enum ErrorPhase {
    LEXICAL("Lexical error"),
    SYNTAX("Syntax error"),
    SEMANTIC("Semantic error");

    private final String label;

    ErrorPhase(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
