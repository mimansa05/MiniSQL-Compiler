package minisql.ast;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * AST node for {@code CREATE TABLE <name> (...);}.
 */
public final class CreateTableStmt extends Statement {

    private final String tableName;
    private final List<ColumnDef> columns;

    public CreateTableStmt(String tableName, List<ColumnDef> columns, int line, int column) {
        super(line, column);
        this.tableName = tableName;
        this.columns = columns == null
                ? Collections.emptyList()
                : Collections.unmodifiableList(new ArrayList<>(columns));
    }

    public String getTableName() {
        return tableName;
    }

    public List<ColumnDef> getColumns() {
        return columns;
    }
}
