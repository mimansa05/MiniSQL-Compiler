package minisql.ast;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * AST node for {@code UPDATE <table> SET col = expr, ... WHERE <cond>;}.
 */
public final class UpdateStmt extends Statement {

    private final String tableName;
    private final List<Assignment> assignments;
    private final Condition whereClause;

    public UpdateStmt(String tableName, List<Assignment> assignments, Condition whereClause,
                      int line, int column) {
        super(line, column);
        this.tableName = tableName;
        this.assignments = assignments == null
                ? Collections.emptyList()
                : Collections.unmodifiableList(new ArrayList<>(assignments));
        this.whereClause = whereClause;
    }

    public String getTableName() {
        return tableName;
    }

    public List<Assignment> getAssignments() {
        return assignments;
    }

    public Condition getWhereClause() {
        return whereClause;
    }
}
