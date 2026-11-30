package minisql.symboltable;

/**
 * Supported MiniSQL column and expression data types.
 */
public enum DataType {
    INT,
    FLOAT,
    TEXT,
    BOOLEAN;

    /**
     * Controls whether an INT value can implicitly widen to a FLOAT target.
     */
    public static final boolean ALLOW_INT_TO_FLOAT_WIDENING = true;

    public boolean isNumeric() {
        return this == INT || this == FLOAT;
    }

    /**
     * Checks whether a value of {@code source} type can be assigned or inserted
     * into a target of {@code this} type.
     */
    public boolean isAssignableFrom(DataType source) {
        if (source == null) {
            return false;
        }
        if (this == source) {
            return true;
        }
        return ALLOW_INT_TO_FLOAT_WIDENING && this == FLOAT && source == INT;
    }

    /**
     * Returns the common numeric result type for arithmetic operations.
     */
    public static DataType numericResult(DataType left, DataType right) {
        if (left == null || right == null || !left.isNumeric() || !right.isNumeric()) {
            return null;
        }
        return (left == FLOAT || right == FLOAT) ? FLOAT : INT;
    }
}
