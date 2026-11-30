package minisql.semantic;

import minisql.ast.Program;
import minisql.symboltable.SymbolTable;

/**
 * Output of Phase 3 (Semantic Analysis): the annotated AST paired with the populated
 * symbol table and overall semantic validity status.
 */
public final class ValidatedProgram {

    private final Program program;
    private final SymbolTable symbolTable;
    private final boolean valid;

    public ValidatedProgram(Program program, SymbolTable symbolTable, boolean valid) {
        this.program = program;
        this.symbolTable = symbolTable;
        this.valid = valid;
    }

    public Program getProgram() {
        return program;
    }

    public SymbolTable getSymbolTable() {
        return symbolTable;
    }

    public boolean isValid() {
        return valid;
    }
}
