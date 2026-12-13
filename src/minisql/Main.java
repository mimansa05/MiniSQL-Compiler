package minisql;

import java.util.Arrays;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import minisql.ast.ColumnDef;
import minisql.ast.Condition;
import minisql.ast.CreateTableStmt;
import minisql.ast.IdentifierExpr;
import minisql.ast.InsertStmt;
import minisql.ast.LiteralExpr;
import minisql.ast.Program;
import minisql.ast.RelOp;
import minisql.ast.SelectStmt;
import minisql.error.ErrorReporter;
import minisql.lexer.Lexer;
import minisql.lexer.Token;
import minisql.semantic.SemanticAnalyzer;
import minisql.semantic.ValidatedProgram;
import minisql.symboltable.DataType;
import minisql.symboltable.SymbolTable;
import minisql.intermediate.TACGenerator;
import minisql.intermediate.TACInstruction;
import minisql.optimization.CodeOptimizer;
import minisql.target.TargetCodeGenerator;
import minisql.ast.Assignment;
import minisql.ast.UpdateStmt;
import minisql.ast.DeleteStmt;

public class Main {

    public static void main(String[] args) {
    runValidDemo();
    System.out.println();
    runInvalidSemanticDemo();
    runOptimizationDemo();
}

    private static void runValidDemo() {
        String input =
                "CREATE TABLE Students (id INT, name TEXT, marks INT);\n"
                + "INSERT INTO Students VALUES (1, 'Aman', 90);\n"
                + "SELECT name, marks FROM Students WHERE marks > 80;";

        System.out.println("=== Demo 1: Valid MiniSQL Pipeline (with Temp AST Stub) ===");
        ErrorReporter reporter = new ErrorReporter();

        // Phase 1: Lexical Analysis
        Lexer lexer = new Lexer(input, reporter);
        List<Token> tokens = lexer.scanTokens();
        System.out.println("Tokens scanned: " + tokens.size());

        // Phase 2: Temporary AST Stub (replace with Member 1's Parser when merged)
        Program ast = new Program(Arrays.asList(
                new CreateTableStmt(
                        "Students",
                        Arrays.asList(
                                new ColumnDef("id", DataType.INT, 1, 24),
                                new ColumnDef("name", DataType.TEXT, 1, 32),
                                new ColumnDef("marks", DataType.INT, 1, 43)),
                        1, 1),
                new InsertStmt(
                        "Students",
                        Arrays.asList(
                                new LiteralExpr(1, DataType.INT, 2, 30),
                                new LiteralExpr("Aman", DataType.TEXT, 2, 33),
                                new LiteralExpr(90, DataType.INT, 2, 41)),
                        2, 1),
                new SelectStmt(
                        false,
                        Arrays.asList("name", "marks"),
                        "Students",
                        new Condition(
                                new IdentifierExpr("marks", 3, 39),
                                RelOp.GREATER_THAN,
                                new LiteralExpr(80, DataType.INT, 3, 47),
                                3, 45),
                        3, 1
                ),
                new UpdateStmt(
                        "Students",
                        Arrays.asList(
                                new Assignment(
                                        "marks",
                                        new LiteralExpr(95, DataType.INT, 4, 25),
                                        4, 20)
                        ),
                        new Condition(
                                new IdentifierExpr("id", 4, 39),
                                RelOp.EQUAL,
                                new LiteralExpr(1, DataType.INT, 4, 44),
                                4, 42),
                        4, 1
                ),
                new DeleteStmt(
                        "Students",
                        new Condition(
                                new IdentifierExpr("id", 5, 30),
                                RelOp.EQUAL,
                                new LiteralExpr(1, DataType.INT, 5, 35),
                                5, 33),
                        5, 1
                )
        ));

        // Phase 3: Semantic Analysis + Symbol Table
        SymbolTable symbolTable = new SymbolTable();
        SemanticAnalyzer semanticAnalyzer = new SemanticAnalyzer(symbolTable, reporter);
        ValidatedProgram validated = semanticAnalyzer.analyze(ast);

        if (reporter.hasAnyErrors()) {
            reporter.printAll();
        } else {
            System.out.println("Semantic validation: PASSED (valid=" + validated.isValid() + ")");
            System.out.println("Symbol Table:");
            System.out.println(symbolTable.formatTable());

            List<TACInstruction> tac = new TACGenerator().generate(validated);
            List<TACInstruction> optimized = new CodeOptimizer().optimize(tac);
            System.out.println("TAC:");
            for (TACInstruction instruction : tac) {
                System.out.println("  " + instruction);
            }
            System.out.println("Optimized TAC:");
            for (TACInstruction instruction : optimized) {
                System.out.println("  " + instruction);
            }
            System.out.println("Target Code:");
            for (String instruction : new TargetCodeGenerator().generate(optimized)) {
                System.out.println("  " + instruction);
            }
        }
    }

    private static void runInvalidSemanticDemo() {
        String input =
                "CREATE TABLE Students (id INT, name TEXT, marks INT);\n"
                + "SELECT age FROM Students;";

        System.out.println("=== Demo 2: Semantic Error Detection (with Temp AST Stub) ===");
        ErrorReporter reporter = new ErrorReporter();
        Lexer lexer = new Lexer(input, reporter);
        lexer.scanTokens();

        Program ast = new Program(Arrays.asList(
                new CreateTableStmt(
                        "Students",
                        Arrays.asList(
                                new ColumnDef("id", DataType.INT, 1, 24),
                                new ColumnDef("name", DataType.TEXT, 1, 32),
                                new ColumnDef("marks", DataType.INT, 1, 43)),
                        1, 1),
                new SelectStmt(
                        false,
                        Collections.singletonList("age"),
                        "Students",
                        null,
                        2, 8)
        ));

        SemanticAnalyzer semanticAnalyzer = new SemanticAnalyzer(new SymbolTable(), reporter);
        semanticAnalyzer.analyze(ast);
        reporter.printAll();
    }
    private static void runOptimizationDemo() {
        System.out.println("\n=== Demo 3: Code Optimization ===");
    
        List<TACInstruction> tac = new ArrayList<>();
    
        tac.add(new TACInstruction("+", "10", "20", "t1"));
        tac.add(new TACInstruction("*", "t1", "2", "t2"));
        tac.add(new TACInstruction("ASSIGN", "t2", "", "result"));
    
        CodeOptimizer optimizer = new CodeOptimizer();
        List<TACInstruction> optimized = optimizer.optimize(tac);
    
        System.out.println("Before Optimization:");
        for (TACInstruction i : tac) {
            System.out.println("  " + i);
        }
    
        System.out.println("After Optimization:");
        for (TACInstruction i : optimized) {
            System.out.println("  " + i);
        }
    }
}
