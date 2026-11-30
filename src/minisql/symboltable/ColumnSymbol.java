package minisql.symboltable;

import java.util.Objects;

/**
 * Symbol table entry representing a single column declared inside a table.
 */
public final class ColumnSymbol {

    private final String name;
    private final DataType type;
    private final int position;
    private final String scope;
    private final int line;
    private final int column;

    public ColumnSymbol(String name, DataType type, int position, String scope, int line, int column) {
        this.name = Objects.requireNonNull(name, "column name must not be null");
        this.type = Objects.requireNonNull(type, "column type must not be null");
        this.position = position;
        this.scope = Objects.requireNonNull(scope, "scope must not be null");
        this.line = line;
        this.column = column;
    }

    public String getName() {
        return name;
    }

    public DataType getType() {
        return type;
    }

    public int getPosition() {
        return position;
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

    @Override
    public String toString() {
        return "ColumnSymbol{" +
                "name='" + name + '\'' +
                ", type=" + type +
                ", position=" + position +
                ", scope='" + scope + '\'' +
                '}';
    }
}
