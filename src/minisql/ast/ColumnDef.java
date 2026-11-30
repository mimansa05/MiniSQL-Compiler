package minisql.ast;

import minisql.symboltable.DataType;

/**
 * Column definition inside a CREATE TABLE statement.
 */
public final class ColumnDef extends AstNode {

    private final String columnName;
    private final DataType dataType;

    public ColumnDef(String columnName, DataType dataType, int line, int column) {
        super(line, column);
        this.columnName = columnName;
        this.dataType = dataType;
    }

    public String getColumnName() {
        return columnName;
    }

    public DataType getDataType() {
        return dataType;
    }
}
