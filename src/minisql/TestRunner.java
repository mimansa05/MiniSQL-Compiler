package minisql;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import minisql.error.CompilerError;
import minisql.error.ErrorPhase;

/**
 * Runs every test program in {@code testcases/valid} and {@code testcases/invalid}
 * through the full compiler and checks the result against the expectations written
 * in each file's header comments:
 *
 * <pre>
 * -- TEST: V1
 * -- DESCRIPTION: what the test checks
 * -- EXPECT: VALID | LEXICAL | SYNTAX | SEMANTIC
 * -- EXPECT-ERROR: text that must appear in one of the error messages   (repeatable)
 * </pre>
 *
 * Writes the full compiler output of each test to {@code outputs/<test>.txt} and a
 * summary table to {@code outputs/test_results.md}. Exits with status 1 if any test fails.
 *
 * <pre>java -cp out minisql.TestRunner [projectRoot]</pre>
 */
public final class TestRunner {

    private static final class TestCase {
        Path file;
        String id = "?";
        String description = "";
        String expected = "VALID";
        List<String> expectedErrors = new ArrayList<>();
        String source;

        String actual;
        List<String> problems = new ArrayList<>();
        Compiler.Result result;

        boolean passed() {
            return problems.isEmpty();
        }
    }

    public static void main(String[] args) throws IOException {
        Path root = Paths.get(args.length > 0 ? args[0] : ".");
        Path outputs = root.resolve("outputs");
        Files.createDirectories(outputs);

        List<TestCase> tests = new ArrayList<>();
        tests.addAll(load(root.resolve("testcases").resolve("valid")));
        tests.addAll(load(root.resolve("testcases").resolve("invalid")));
        if (tests.isEmpty()) {
            System.err.println("No test files found under " + root.resolve("testcases").toAbsolutePath());
            System.exit(2);
        }

        int passed = 0;
        for (TestCase t : tests) {
            run(t);
            String name = t.file.getFileName().toString().replaceAll("\\.sql$", "");
            Files.write(outputs.resolve(name + ".txt"),
                    ("Test " + t.id + ": " + t.description + System.lineSeparator()
                            + "Source file: testcases/" + t.file.getParent().getFileName() + "/"
                            + t.file.getFileName() + System.lineSeparator()
                            + t.result.formatReport()).getBytes(StandardCharsets.UTF_8));

            System.out.printf("[%s] %-4s %-40s expected %-8s actual %-8s%n",
                    t.passed() ? "PASS" : "FAIL", t.id, t.file.getFileName(), t.expected, t.actual);
            for (String problem : t.problems) {
                System.out.println("         " + problem);
            }
            if (t.passed()) {
                passed++;
            }
        }

        Files.write(outputs.resolve("test_results.md"),
                summary(tests, passed).getBytes(StandardCharsets.UTF_8));

        System.out.println();
        System.out.printf("%d of %d tests passed. Results written to %s%n",
                passed, tests.size(), outputs.resolve("test_results.md"));
        System.exit(passed == tests.size() ? 0 : 1);
    }

    private static List<TestCase> load(Path dir) throws IOException {
        List<Path> files = new ArrayList<>();
        if (Files.isDirectory(dir)) {
            try (DirectoryStream<Path> stream = Files.newDirectoryStream(dir, "*.sql")) {
                for (Path p : stream) {
                    files.add(p);
                }
            }
        }
        files.sort(null);

        List<TestCase> tests = new ArrayList<>();
        for (Path file : files) {
            TestCase t = new TestCase();
            t.file = file;
            t.source = new String(Files.readAllBytes(file), StandardCharsets.UTF_8);
            for (String line : t.source.split("\\R")) {
                String l = line.trim();
                if (!l.startsWith("--")) {
                    continue;
                }
                String body = l.substring(2).trim();
                if (body.startsWith("TEST:")) {
                    t.id = body.substring(5).trim();
                } else if (body.startsWith("DESCRIPTION:")) {
                    t.description = body.substring(12).trim();
                } else if (body.startsWith("EXPECT-ERROR:")) {
                    t.expectedErrors.add(body.substring(13).trim());
                } else if (body.startsWith("EXPECT:")) {
                    t.expected = body.substring(7).trim().toUpperCase(Locale.ROOT);
                }
            }
            tests.add(t);
        }
        return tests;
    }

    private static void run(TestCase t) {
        t.result = new Compiler().compile(t.source);
        ErrorPhase failed = t.result.failedPhase();
        t.actual = failed == null ? "VALID" : failed.name();

        if (!t.expected.equals(t.actual)) {
            t.problems.add("expected " + t.expected + " but compilation result was " + t.actual);
        }
        if ("VALID".equals(t.expected) && t.result.targetCode == null) {
            t.problems.add("no target code was generated");
        }
        for (String expectedError : t.expectedErrors) {
            boolean found = false;
            for (CompilerError e : t.result.errors.getErrors()) {
                if (e.format().contains(expectedError)) {
                    found = true;
                    break;
                }
            }
            if (!found) {
                t.problems.add("missing expected error: " + expectedError);
            }
        }
    }

    private static String summary(List<TestCase> tests, int passed) {
        StringBuilder sb = new StringBuilder();
        String nl = "\n";
        sb.append("# MiniSQL Compiler - Test Results").append(nl).append(nl);
        sb.append("Generated by `java -cp out minisql.TestRunner`. Each test runs through the complete compiler ")
                .append("(lexer -> parser -> semantic analysis -> TAC -> optimizer -> target code). ")
                .append("The full output of every test is in `outputs/<test-file>.txt`.").append(nl).append(nl);
        sb.append("**Result: ").append(passed).append(" of ").append(tests.size()).append(" tests passed.**")
                .append(nl).append(nl);

        sb.append("| ID | Test file | Description | Expected | Actual | Errors | Status |").append(nl);
        sb.append("| :--- | :--- | :--- | :--- | :--- | ---: | :---: |").append(nl);
        for (TestCase t : tests) {
            sb.append("| ").append(t.id)
                    .append(" | `").append(t.file.getFileName()).append('`')
                    .append(" | ").append(t.description.replace("|", "\\|"))
                    .append(" | ").append(t.expected)
                    .append(" | ").append(t.actual)
                    .append(" | ").append(t.result.errors.getErrorCount())
                    .append(" | ").append(t.passed() ? "PASS" : "**FAIL**")
                    .append(" |").append(nl);
        }

        sb.append(nl).append("## Details").append(nl);
        for (TestCase t : tests) {
            sb.append(nl).append("### ").append(t.id).append(" - ").append(t.description).append(nl).append(nl);
            sb.append("Input (`testcases/").append(t.file.getParent().getFileName()).append('/')
                    .append(t.file.getFileName()).append("`):").append(nl).append(nl);
            sb.append("```sql").append(nl).append(t.source.trim().replace("\r", "")).append(nl)
                    .append("```").append(nl).append(nl);
            if (t.result.succeeded()) {
                sb.append("Actual output: compiled successfully. ")
                        .append(t.result.tac.size()).append(" TAC instructions, ")
                        .append(t.result.optimizedTac.size()).append(" after optimization, ")
                        .append(t.result.targetCode.size()).append(" target instructions.").append(nl);
                if (!t.result.optimizationLog.isEmpty()) {
                    sb.append(nl).append("Optimizations applied:").append(nl).append(nl);
                    for (String entry : t.result.optimizationLog) {
                        sb.append("- `").append(entry).append('`').append(nl);
                    }
                }
            } else {
                sb.append("Actual output:").append(nl).append(nl).append("```text").append(nl);
                for (CompilerError e : t.result.errors.getErrors()) {
                    sb.append(e.format()).append(nl);
                }
                sb.append("```").append(nl);
            }
            sb.append(nl).append("Status: ").append(t.passed() ? "PASS" : "**FAIL**").append(nl);
            for (String problem : t.problems) {
                sb.append("- ").append(problem).append(nl);
            }
        }
        return sb.toString();
    }
}
