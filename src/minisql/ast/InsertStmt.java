package minisql.ast;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * AST node for {@code INSERT INTO <table> VALUES (...);}.
 */
public final class InsertStmt extends Statement {

    private final String tableName;
    private final List<Expr> values;

    public InsertStmt(String tableName, List<Expr> values, int line, int column) {
        super(line, column);
        this.tableName = tableName;
        this.values = values == null
                ? Collections.emptyList()
                : Collections.unmodifiableList(new ArrayList<>(values));
    }

    public String getTableName() {
        return tableName;
    }

    public List<Expr> getValues() {
        return values;
    }
}
