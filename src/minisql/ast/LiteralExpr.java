package minisql.ast;

import minisql.symboltable.DataType;

/**
 * Literal value expression (integer, float, string, or boolean).
 */
public final class LiteralExpr extends Expr {

    private final Object value;
    private final DataType literalType;

    public LiteralExpr(Object value, DataType literalType, int line, int column) {
        super(line, column);
        this.value = value;
        this.literalType = literalType;
    }

    public Object getValue() {
        return value;
    }

    public DataType getLiteralType() {
        return literalType;
    }
}
