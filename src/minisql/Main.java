package minisql;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;

/**
 * Command-line entry point for the MiniSQL compiler.
 *
 * <pre>
 * java -cp out minisql.Main                      compile the built-in demo program
 * java -cp out minisql.Main path/to/file.sql     compile a MiniSQL source file
 * java -cp out minisql.Main -e "SELECT ...;"     compile a query given on the command line
 * </pre>
 *
 * Exit status is 0 on success and 1 if any lexical, syntax or semantic error is found.
 */
public class Main {

    static final String DEMO_PROGRAM =
            "-- Built-in demo: the example program from the project plan\n"
            + "CREATE TABLE Students (\n"
            + "    id INT,\n"
            + "    name TEXT,\n"
            + "    marks INT\n"
            + ");\n"
            + "\n"
            + "INSERT INTO Students VALUES (1, 'Aman', 90);\n"
            + "\n"
            + "SELECT name, marks\n"
            + "FROM Students\n"
            + "WHERE marks > 40 + 40;\n";

    public static void main(String[] args) {
        String source;
        String label;
        try {
            if (args.length == 0) {
                source = DEMO_PROGRAM;
                label = "built-in demo program";
            } else if (args[0].equals("-h") || args[0].equals("--help")) {
                printUsage();
                return;
            } else if (args[0].equals("-e")) {
                if (args.length < 2) {
                    printUsage();
                    System.exit(2);
                    return;
                }
                source = args[1];
                label = "command-line query";
            } else {
                source = new String(Files.readAllBytes(Paths.get(args[0])), StandardCharsets.UTF_8);
                label = args[0];
            }
        } catch (IOException e) {
            System.err.println("Cannot read source file: " + e.getMessage());
            System.exit(2);
            return;
        }

        System.out.println("MiniSQL Compiler - compiling " + label);
        System.out.println();
        System.out.println("=== SOURCE ===");
        String[] lines = source.split("\\R", -1);
        for (int i = 0; i < lines.length; i++) {
            if (i == lines.length - 1 && lines[i].isEmpty()) {
                break;
            }
            System.out.printf("  %3d | %s%n", i + 1, lines[i]);
        }

        Compiler.Result result = new Compiler().compile(source);
        System.out.print(result.formatReport());
        System.exit(result.succeeded() ? 0 : 1);
    }

    private static void printUsage() {
        System.out.println("Usage:");
        System.out.println("  java -cp out minisql.Main                   compile the built-in demo program");
        System.out.println("  java -cp out minisql.Main <file.sql>        compile a MiniSQL source file");
        System.out.println("  java -cp out minisql.Main -e \"<query>\"      compile a query given inline");
        System.out.println("  java -cp out minisql.TestRunner             run every test in testcases/");
    }
}
