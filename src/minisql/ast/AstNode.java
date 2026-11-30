package minisql.ast;

/**
 * Temporary AST stub base node carrying source coordinates for diagnostics.
 * TODO: Align or replace with Member 1's parser AST when Phase 2 is merged.
 */
public abstract class AstNode {

    private final int line;
    private final int column;

    protected AstNode(int line, int column) {
        this.line = line;
        this.column = column;
    }

    public int getLine() {
        return line;
    }

    public int getColumn() {
        return column;
    }
}
