package minisql.ast;

/**
 * Relational comparison operators supported in WHERE conditions.
 */
public enum RelOp {
    EQUAL("="),
    NOT_EQUAL("!="),
    LESS_THAN("<"),
    LESS_THAN_EQUAL("<="),
    GREATER_THAN(">"),
    GREATER_THAN_EQUAL(">=");

    private final String symbol;

    RelOp(String symbol) {
        this.symbol = symbol;
    }

    public String getSymbol() {
        return symbol;
    }

    /**
     * Ordering operators require numeric operands, whereas equality operators
     * apply to any compatible pair of types.
     */
    public boolean isOrdering() {
        return this != EQUAL && this != NOT_EQUAL;
    }
}
