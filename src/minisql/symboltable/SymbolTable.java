package minisql.symboltable;

import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Two-level static symbol table for MiniSQL:
 * global table declarations and table-scoped ordered column declarations.
 */
public class SymbolTable {

    private final Map<String, TableSymbol> tables = new LinkedHashMap<>();

    /**
     * Registers a table declaration. Returns false if a table with the same name
     * is already declared.
     */
    public boolean declareTable(TableSymbol table) {
        if (table == null || tables.containsKey(table.getName())) {
            return false;
        }
        tables.put(table.getName(), table);
        return true;
    }

    public boolean hasTable(String tableName) {
        return tables.containsKey(tableName);
    }

    public TableSymbol lookupTable(String tableName) {
        return tables.get(tableName);
    }

    /**
     * Resolves a column strictly within the given table scope.
     */
    public ColumnSymbol resolveColumn(String tableName, String columnName) {
        TableSymbol table = tables.get(tableName);
        if (table == null) {
            return null;
        }
        return table.getColumn(columnName);
    }

    public Collection<TableSymbol> getTables() {
        return Collections.unmodifiableCollection(tables.values());
    }

    public void clear() {
        tables.clear();
    }

    /**
     * Formats the symbol table as an ASCII table for CLI output, test logs, and demo evidence.
     */
    public String formatTable() {
        StringBuilder sb = new StringBuilder();
        String border = "+------------------+------------------+----------+----------+------------------+";
        sb.append(border).append(System.lineSeparator());
        sb.append(String.format("| %-16s | %-16s | %-8s | %-8s | %-16s |%n",
                "Table", "Column", "Type", "Position", "Scope"));
        sb.append(border).append(System.lineSeparator());

        if (tables.isEmpty()) {
            sb.append(String.format("| %-76s |%n", "(empty symbol table)"));
        } else {
            for (TableSymbol table : tables.values()) {
                for (ColumnSymbol col : table.getColumns()) {
                    sb.append(String.format("| %-16s | %-16s | %-8s | %-8d | %-16s |%n",
                            table.getName(),
                            col.getName(),
                            col.getType(),
                            col.getPosition(),
                            col.getScope()));
                }
            }
        }
        sb.append(border);
        return sb.toString();
    }

    @Override
    public String toString() {
        return formatTable();
    }
}
