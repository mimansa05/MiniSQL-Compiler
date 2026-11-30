package minisql.ast;

/**
 * Column assignment inside an UPDATE statement ({@code col = expr}).
 */
public final class Assignment extends AstNode {

    private final String columnName;
    private final Expr value;

    public Assignment(String columnName, Expr value, int line, int column) {
        super(line, column);
        this.columnName = columnName;
        this.value = value;
    }

    public String getColumnName() {
        return columnName;
    }

    public Expr getValue() {
        return value;
    }
}
