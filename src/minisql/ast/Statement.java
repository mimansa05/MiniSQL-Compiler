package minisql.ast;

/**
 * Base class for all MiniSQL AST statement nodes.
 */
public abstract class Statement extends AstNode {

    protected Statement(int line, int column) {
        super(line, column);
    }
}
