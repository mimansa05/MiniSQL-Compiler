package minisql.ast;

/**
 * AST node for {@code DELETE FROM <table> WHERE <cond>;}.
 */
public final class DeleteStmt extends Statement {

    private final String tableName;
    private final Condition whereClause;

    public DeleteStmt(String tableName, Condition whereClause, int line, int column) {
        super(line, column);
        this.tableName = tableName;
        this.whereClause = whereClause;
    }

    public String getTableName() {
        return tableName;
    }

    public Condition getWhereClause() {
        return whereClause;
    }
}
