package minisql.ast;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import minisql.symboltable.ColumnSymbol;

/**
 * AST node for {@code SELECT (* | col1, ...) FROM <table> [WHERE <cond>];}.
 */
public final class SelectStmt extends Statement {

    private final boolean selectAll;
    private final List<String> columns;
    private final String tableName;
    private final Condition whereClause;
    private List<ColumnSymbol> resolvedColumns = Collections.emptyList();

    public SelectStmt(boolean selectAll, List<String> columns, String tableName,
                      Condition whereClause, int line, int column) {
        super(line, column);
        this.selectAll = selectAll;
        this.columns = columns == null
                ? Collections.emptyList()
                : Collections.unmodifiableList(new ArrayList<>(columns));
        this.tableName = tableName;
        this.whereClause = whereClause;
    }

    public boolean isSelectAll() {
        return selectAll;
    }

    public List<String> getColumns() {
        return columns;
    }

    public String getTableName() {
        return tableName;
    }

    public Condition getWhereClause() {
        return whereClause;
    }

    public List<ColumnSymbol> getResolvedColumns() {
        return resolvedColumns;
    }

    public void setResolvedColumns(List<ColumnSymbol> resolvedColumns) {
        this.resolvedColumns = resolvedColumns == null
                ? Collections.emptyList()
                : Collections.unmodifiableList(new ArrayList<>(resolvedColumns));
    }
}
