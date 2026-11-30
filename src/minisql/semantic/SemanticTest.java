package minisql.semantic;

import java.util.Arrays;
import java.util.Collections;
import minisql.ast.Assignment;
import minisql.ast.BinaryExpr;
import minisql.ast.ColumnDef;
import minisql.ast.Condition;
import minisql.ast.CreateTableStmt;
import minisql.ast.DeleteStmt;
import minisql.ast.IdentifierExpr;
import minisql.ast.InsertStmt;
import minisql.ast.LiteralExpr;
import minisql.ast.Program;
import minisql.ast.RelOp;
import minisql.ast.SelectStmt;
import minisql.ast.UnaryExpr;
import minisql.ast.UpdateStmt;
import minisql.error.ErrorPhase;
import minisql.error.ErrorReporter;
import minisql.lexer.Lexer;
import minisql.symboltable.DataType;
import minisql.symboltable.SymbolTable;

/**
 * Automated unit and integration tests for Member 2 modules:
 * ErrorReporter, SymbolTable, SemanticAnalyzer, and Lexer error integration.
 * Uses the temporary AST stub until Member 1's Parser is merged.
 */
public class SemanticTest {

    private static int passed = 0;
    private static int failed = 0;

    public static void main(String[] args) {
        testValidCreateInsertSelectUpdateDelete();
        testIntToFloatWideningAndMultiTableScope();
        testPhaseGatingOnLexicalError();
        testDuplicateTableAndColumn();
        testUndeclaredTableAndColumns();
        testInsertCountAndTypeMismatch();
        testUpdateDeleteValidation();
        testExpressionAndConditionTypeErrors();

        System.out.println("========================================");
        System.out.println("SemanticTest Summary: " + passed + " passed, " + failed + " failed.");
        System.out.println("========================================");

        if (failed > 0) {
            System.exit(1);
        }
    }

    private static CreateTableStmt createStudentsTable(int line) {
        return new CreateTableStmt(
                "Students",
                Arrays.asList(
                        new ColumnDef("id", DataType.INT, line, 1),
                        new ColumnDef("name", DataType.TEXT, line, 10),
                        new ColumnDef("marks", DataType.INT, line, 20),
                        new ColumnDef("gpa", DataType.FLOAT, line, 30),
                        new ColumnDef("active", DataType.BOOLEAN, line, 40)
                ),
                line,
                1);
    }

    private static void testValidCreateInsertSelectUpdateDelete() {
        ErrorReporter reporter = new ErrorReporter();
        SymbolTable symTable = new SymbolTable();
        SemanticAnalyzer analyzer = new SemanticAnalyzer(symTable, reporter);

        SelectStmt selectStar = new SelectStmt(
                true,
                Collections.emptyList(),
                "Students",
                new Condition(
                        new IdentifierExpr("marks", 4, 30),
                        RelOp.GREATER_THAN,
                        new BinaryExpr(
                                new LiteralExpr(40, DataType.INT, 4, 38),
                                "+",
                                new LiteralExpr(40, DataType.INT, 4, 43),
                                4, 41),
                        4, 36),
                4, 1);

        Program program = new Program(Arrays.asList(
                createStudentsTable(1),
                new InsertStmt(
                        "Students",
                        Arrays.asList(
                                new LiteralExpr(1, DataType.INT, 2, 29),
                                new LiteralExpr("Aman", DataType.TEXT, 2, 32),
                                new LiteralExpr(90, DataType.INT, 2, 40),
                                new LiteralExpr(8.5, DataType.FLOAT, 2, 44),
                                new LiteralExpr(true, DataType.BOOLEAN, 2, 49)
                        ),
                        2, 1),
                new SelectStmt(
                        false,
                        Arrays.asList("name", "marks"),
                        "Students",
                        null,
                        3, 1),
                selectStar,
                new UpdateStmt(
                        "Students",
                        Collections.singletonList(
                                new Assignment(
                                        "marks",
                                        new BinaryExpr(
                                                new IdentifierExpr("marks", 5, 28),
                                                "+",
                                                new LiteralExpr(5, DataType.INT, 5, 36),
                                                5, 34),
                                        5, 20)),
                        new Condition(
                                new IdentifierExpr("id", 5, 44),
                                RelOp.EQUAL,
                                new LiteralExpr(1, DataType.INT, 5, 49),
                                5, 47),
                        5, 1),
                new DeleteStmt(
                        "Students",
                        new Condition(
                                new IdentifierExpr("active", 6, 28),
                                RelOp.EQUAL,
                                new LiteralExpr(false, DataType.BOOLEAN, 6, 37),
                                6, 35),
                        6, 1)
        ));

        ValidatedProgram result = analyzer.analyze(program);
        assertTrue("V1-V5 Valid pipeline succeeds", result.isValid() && !reporter.hasAnyErrors(), reporter);
        assertTrue("V3 SELECT * resolves 5 columns", selectStar.getResolvedColumns().size() == 5, reporter);
        assertTrue("V4 Arithmetic expression resolves to INT",
                selectStar.getWhereClause().getRight().getResolvedType() == DataType.INT, reporter);
    }

    private static void testIntToFloatWideningAndMultiTableScope() {
        ErrorReporter reporter = new ErrorReporter();
        SymbolTable symTable = new SymbolTable();
        SemanticAnalyzer analyzer = new SemanticAnalyzer(symTable, reporter);

        Program program = new Program(Arrays.asList(
                createStudentsTable(1),
                new CreateTableStmt(
                        "Courses",
                        Arrays.asList(
                                new ColumnDef("id", DataType.INT, 2, 1),
                                new ColumnDef("title", DataType.TEXT, 2, 10)
                        ),
                        2, 1),
                new InsertStmt(
                        "Students",
                        Arrays.asList(
                                new LiteralExpr(2, DataType.INT, 3, 1),
                                new LiteralExpr("Riya", DataType.TEXT, 3, 5),
                                new LiteralExpr(85, DataType.INT, 3, 12),
                                new LiteralExpr(9, DataType.INT, 3, 16), // INT widened to FLOAT
                                new LiteralExpr(true, DataType.BOOLEAN, 3, 20)
                        ),
                        3, 1)
        ));

        ValidatedProgram result = analyzer.analyze(program);
        assertTrue("Multi-table scope + INT->FLOAT widening succeeds",
                result.isValid() && symTable.hasTable("Students") && symTable.hasTable("Courses"),
                reporter);
    }

    private static void testPhaseGatingOnLexicalError() {
        ErrorReporter reporter = new ErrorReporter();
        Lexer lexer = new Lexer("SELECT @name FROM Students;", reporter);
        lexer.scanTokens();

        SemanticAnalyzer analyzer = new SemanticAnalyzer(new SymbolTable(), reporter);
        // Even if an AST from an undeclared table were passed, frontend errors gate semantic checks
        Program dummyAst = new Program(Collections.singletonList(
                new SelectStmt(false, Collections.singletonList("name"), "Students", null, 1, 1)
        ));
        ValidatedProgram result = analyzer.analyze(dummyAst);

        assertTrue("Phase gating prevents semantic error after lexical error",
                !result.isValid()
                        && reporter.hasErrors(ErrorPhase.LEXICAL)
                        && !reporter.hasErrors(ErrorPhase.SEMANTIC),
                reporter);
    }

    private static void testDuplicateTableAndColumn() {
        ErrorReporter reporter = new ErrorReporter();
        SemanticAnalyzer analyzer = new SemanticAnalyzer(new SymbolTable(), reporter);

        Program program = new Program(Arrays.asList(
                createStudentsTable(1),
                createStudentsTable(2),
                new CreateTableStmt(
                        "DupCols",
                        Arrays.asList(
                                new ColumnDef("id", DataType.INT, 3, 1),
                                new ColumnDef("id", DataType.TEXT, 3, 10)
                        ),
                        3, 1),
                new CreateTableStmt("EmptyTable", Collections.emptyList(), 4, 1)
        ));

        ValidatedProgram result = analyzer.analyze(program);
        assertTrue("Duplicate table/column and empty table produce 3 semantic errors",
                !result.isValid() && reporter.getErrors(ErrorPhase.SEMANTIC).size() == 3,
                reporter);
    }

    private static void testUndeclaredTableAndColumns() {
        ErrorReporter reporter = new ErrorReporter();
        SemanticAnalyzer analyzer = new SemanticAnalyzer(new SymbolTable(), reporter);

        Program program = new Program(Arrays.asList(
                createStudentsTable(1),
                new SelectStmt(false, Collections.singletonList("name"), "MissingTable", null, 2, 1),
                new SelectStmt(
                        false,
                        Collections.singletonList("age"),
                        "Students",
                        new Condition(
                                new IdentifierExpr("unknownCol", 3, 35),
                                RelOp.GREATER_THAN,
                                new LiteralExpr(10, DataType.INT, 3, 48),
                                3, 46),
                        3, 1)
        ));

        ValidatedProgram result = analyzer.analyze(program);
        assertTrue("Undeclared table and columns produce 3 semantic errors",
                !result.isValid() && reporter.getErrors(ErrorPhase.SEMANTIC).size() == 3,
                reporter);
    }

    private static void testInsertCountAndTypeMismatch() {
        ErrorReporter reporter = new ErrorReporter();
        SemanticAnalyzer analyzer = new SemanticAnalyzer(new SymbolTable(), reporter);

        Program program = new Program(Arrays.asList(
                createStudentsTable(1),
                new InsertStmt(
                        "Students",
                        Arrays.asList(
                                new LiteralExpr(1, DataType.INT, 2, 1),
                                new LiteralExpr("Aman", DataType.TEXT, 2, 5)
                        ),
                        2, 1),
                new InsertStmt(
                        "Students",
                        Arrays.asList(
                                new LiteralExpr("notAnInt", DataType.TEXT, 3, 1),
                                new LiteralExpr("Aman", DataType.TEXT, 3, 12),
                                new LiteralExpr(90, DataType.INT, 3, 20),
                                new LiteralExpr(8.5, DataType.FLOAT, 3, 25),
                                new LiteralExpr(100, DataType.INT, 3, 30)
                        ),
                        3, 1)
        ));

        ValidatedProgram result = analyzer.analyze(program);
        assertTrue("INSERT count mismatch (1) + type mismatches (2) produce 3 errors",
                !result.isValid() && reporter.getErrors(ErrorPhase.SEMANTIC).size() == 3,
                reporter);
    }

    private static void testUpdateDeleteValidation() {
        ErrorReporter reporter = new ErrorReporter();
        SemanticAnalyzer analyzer = new SemanticAnalyzer(new SymbolTable(), reporter);

        Program program = new Program(Arrays.asList(
                createStudentsTable(1),
                new UpdateStmt(
                        "Students",
                        Arrays.asList(
                                new Assignment("marks", new LiteralExpr(true, DataType.BOOLEAN, 2, 25), 2, 20),
                                new Assignment("missingCol", new LiteralExpr(10, DataType.INT, 2, 40), 2, 30)
                        ),
                        null,
                        2, 1),
                new DeleteStmt("Students", null, 3, 1)
        ));

        ValidatedProgram result = analyzer.analyze(program);
        assertTrue("UPDATE missing WHERE + bad type + missing col + DELETE missing WHERE = 4 errors",
                !result.isValid() && reporter.getErrors(ErrorPhase.SEMANTIC).size() == 4,
                reporter);
    }

    private static void testExpressionAndConditionTypeErrors() {
        ErrorReporter reporter = new ErrorReporter();
        SemanticAnalyzer analyzer = new SemanticAnalyzer(new SymbolTable(), reporter);

        Program program = new Program(Arrays.asList(
                createStudentsTable(1),
                new SelectStmt(
                        false,
                        Collections.singletonList("name"),
                        "Students",
                        new Condition(
                                new IdentifierExpr("name", 2, 28),
                                RelOp.GREATER_THAN,
                                new LiteralExpr(10, DataType.INT, 2, 35),
                                2, 33),
                        2, 1),
                new SelectStmt(
                        false,
                        Collections.singletonList("name"),
                        "Students",
                        new Condition(
                                new IdentifierExpr("marks", 3, 28),
                                RelOp.EQUAL,
                                new BinaryExpr(
                                        new IdentifierExpr("name", 3, 36),
                                        "+",
                                        new LiteralExpr(5, DataType.INT, 3, 43),
                                        3, 41),
                                3, 34),
                        3, 1),
                new SelectStmt(
                        false,
                        Collections.singletonList("name"),
                        "Students",
                        new Condition(
                                new IdentifierExpr("marks", 4, 28),
                                RelOp.EQUAL,
                                new BinaryExpr(
                                        new LiteralExpr(10, DataType.INT, 4, 36),
                                        "/",
                                        new LiteralExpr(0, DataType.INT, 4, 41),
                                        4, 39),
                                4, 34),
                        4, 1),
                new SelectStmt(
                        false,
                        Collections.singletonList("name"),
                        "Students",
                        new Condition(
                                new UnaryExpr("-", new IdentifierExpr("name", 5, 29), 5, 28),
                                RelOp.EQUAL,
                                new LiteralExpr(1, DataType.INT, 5, 36),
                                5, 34),
                        5, 1)
        ));

        ValidatedProgram result = analyzer.analyze(program);
        assertTrue("Ordering on TEXT, arithmetic on TEXT, divide by 0, unary - on TEXT = 4 errors",
                !result.isValid() && reporter.getErrors(ErrorPhase.SEMANTIC).size() == 4,
                reporter);
    }

    private static void assertTrue(String name, boolean condition, ErrorReporter reporter) {
        if (condition) {
            passed++;
            System.out.println("[PASS] " + name);
        } else {
            failed++;
            System.out.println("[FAIL] " + name);
            if (reporter.hasAnyErrors()) {
                System.out.println("  Recorded diagnostics:");
                reporter.printAll(System.out);
            }
        }
    }
}
