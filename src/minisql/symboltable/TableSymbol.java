package minisql.symboltable;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Symbol table entry representing a declared MiniSQL table and its ordered columns.
 */
public final class TableSymbol {

    private final String name;
    private final String scope;
    private final int line;
    private final int column;
    private final Map<String, ColumnSymbol> columnsByName = new LinkedHashMap<>();
    private final List<ColumnSymbol> orderedColumns = new ArrayList<>();

    public TableSymbol(String name, int line, int column) {
        this.name = Objects.requireNonNull(name, "table name must not be null");
        this.scope = "GLOBAL";
        this.line = line;
        this.column = column;
    }

    public String getName() {
        return name;
    }

    public String getScope() {
        return scope;
    }

    public int getLine() {
        return line;
    }

    public int getColumn() {
        return column;
    }

    /**
     * Adds a column in declaration order. Returns false if a column with the same
     * case-sensitive name already exists in this table.
     */
    public boolean addColumn(String columnName, DataType type, int line, int column) {
        if (columnsByName.containsKey(columnName)) {
            return false;
        }
        int position = orderedColumns.size();
        ColumnSymbol symbol = new ColumnSymbol(columnName, type, position, name, line, column);
        columnsByName.put(columnName, symbol);
        orderedColumns.add(symbol);
        return true;
    }

    public boolean hasColumn(String columnName) {
        return columnsByName.containsKey(columnName);
    }

    public ColumnSymbol getColumn(String columnName) {
        return columnsByName.get(columnName);
    }

    public ColumnSymbol getColumn(int position) {
        if (position < 0 || position >= orderedColumns.size()) {
            return null;
        }
        return orderedColumns.get(position);
    }

    public int getColumnCount() {
        return orderedColumns.size();
    }

    public List<ColumnSymbol> getColumns() {
        return Collections.unmodifiableList(orderedColumns);
    }
}
