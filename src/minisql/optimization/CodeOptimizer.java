package minisql.optimization;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import minisql.intermediate.TACInstruction;
import minisql.intermediate.TACOperands;

/**
 * Phase 5: machine-independent optimization of Three-Address Code.
 *
 * <p>Techniques, applied in one forward pass followed by a backward clean-up:
 * <ol>
 *   <li><b>Constant folding</b>: {@code t1 = 40 + 40} becomes {@code t1 = 80}.</li>
 *   <li><b>Algebraic simplification</b>: {@code x + 0}, {@code x - 0}, {@code x * 1},
 *       {@code x / 1} become a copy of {@code x}.</li>
 *   <li><b>Constant propagation</b>: later uses of a temporary holding a constant are
 *       replaced by the constant, including inside FILTER conditions and INSERT lists.</li>
 *   <li><b>Copy propagation</b>: later uses of a temporary that is a plain copy of
 *       another operand are replaced by that operand.</li>
 *   <li><b>Dead-code elimination</b>: arithmetic/copy instructions whose temporary
 *       result is never used are removed.</li>
 * </ol>
 *
 * <p>Only compiler temporaries ({@code tN}) are propagated. Each temporary is assigned
 * exactly once by the TAC generator, so replacing its uses never changes meaning.
 * Column names are never propagated, because their values change from row to row and
 * from statement to statement.
 */
public final class CodeOptimizer {

    private List<TACInstruction> originalInstructions = new ArrayList<>();
    private final List<String> appliedOptimizations = new ArrayList<>();

    public List<TACInstruction> optimize(List<TACInstruction> instructions) {
        originalInstructions = instructions == null
                ? new ArrayList<>()
                : new ArrayList<>(instructions);
        appliedOptimizations.clear();

        List<TACInstruction> folded = forwardPass(originalInstructions);
        return eliminateDeadCode(folded);
    }

    // ------------------------------------------------------------------ forward pass

    private List<TACInstruction> forwardPass(List<TACInstruction> input) {
        List<TACInstruction> output = new ArrayList<>();
        Map<String, String> constants = new HashMap<>();
        Map<String, String> copies = new HashMap<>();

        for (TACInstruction original : input) {
            String opcode = original.getOpcode();
            String result = original.getResult();

            String arg1 = propagate(original, original.getArg1(), constants, copies);
            String arg2 = propagate(original, original.getArg2(), constants, copies);
            TACInstruction current = new TACInstruction(opcode, arg1, arg2, result);

            if (TACInstruction.isArithmetic(opcode)) {
                current = foldOrSimplify(current);
            } else if ("NEG".equals(opcode) && TACOperands.isNumericLiteral(arg1)) {
                String value = arg1.startsWith("-") ? arg1.substring(1) : "-" + arg1;
                TACInstruction folded = new TACInstruction("ASSIGN", value, "", result);
                log("Constant folding", current, folded);
                current = folded;
            }

            if ("ASSIGN".equals(current.getOpcode()) && TACOperands.isTemp(result)) {
                String value = current.getArg1();
                if (TACOperands.isLiteral(value)) {
                    constants.put(result, value);
                } else {
                    copies.put(result, value);
                }
            }
            output.add(current);
        }
        return output;
    }

    /** Replaces temporaries in one argument, logging constant vs copy propagation. */
    private String propagate(TACInstruction instr, String arg,
                             Map<String, String> constants, Map<String, String> copies) {
        String afterConstants = TACOperands.replaceNames(arg, constants);
        if (!afterConstants.equals(arg)) {
            appliedOptimizations.add("Constant propagation: in '" + instr + "', "
                    + arg + "  =>  " + afterConstants);
        }
        String afterCopies = TACOperands.replaceNames(afterConstants, copies);
        if (!afterCopies.equals(afterConstants)) {
            appliedOptimizations.add("Copy propagation: in '" + instr + "', "
                    + afterConstants + "  =>  " + afterCopies);
        }
        return afterCopies;
    }

    private TACInstruction foldOrSimplify(TACInstruction instr) {
        String op = instr.getOpcode();
        String a = instr.getArg1();
        String b = instr.getArg2();
        String result = instr.getResult();

        // Constant folding
        if (TACOperands.isNumericLiteral(a) && TACOperands.isNumericLiteral(b)) {
            String value = calculate(op, a, b);
            if (value != null) {
                TACInstruction folded = new TACInstruction("ASSIGN", value, "", result);
                log("Constant folding", instr, folded);
                return folded;
            }
            return instr;
        }

        // Algebraic simplification (identities that hold for INT and FLOAT alike)
        String simplified = null;
        if ("+".equals(op) && isZero(b)) {
            simplified = a;
        } else if ("+".equals(op) && isZero(a)) {
            simplified = b;
        } else if ("-".equals(op) && isZero(b)) {
            simplified = a;
        } else if ("*".equals(op) && isOne(b)) {
            simplified = a;
        } else if ("*".equals(op) && isOne(a)) {
            simplified = b;
        } else if ("/".equals(op) && isOne(b)) {
            simplified = a;
        }
        if (simplified != null) {
            TACInstruction copy = new TACInstruction("ASSIGN", simplified, "", result);
            log("Algebraic simplification", instr, copy);
            return copy;
        }
        return instr;
    }

    /**
     * Evaluates {@code a op b}. Two INT literals use integer arithmetic (so 7 / 2 = 3,
     * matching the INT result type); if either is FLOAT the result is FLOAT.
     * Returns null when the operation must not be folded (division by zero).
     */
    private String calculate(String op, String a, String b) {
        if (TACOperands.isIntLiteral(a) && TACOperands.isIntLiteral(b)) {
            long x = Long.parseLong(a);
            long y = Long.parseLong(b);
            switch (op) {
                case "+": return Long.toString(x + y);
                case "-": return Long.toString(x - y);
                case "*": return Long.toString(x * y);
                case "/": return y == 0 ? null : Long.toString(x / y);
                default: return null;
            }
        }
        double x = Double.parseDouble(a);
        double y = Double.parseDouble(b);
        switch (op) {
            case "+": return Double.toString(x + y);
            case "-": return Double.toString(x - y);
            case "*": return Double.toString(x * y);
            case "/": return y == 0 ? null : Double.toString(x / y);
            default: return null;
        }
    }

    private static boolean isZero(String s) {
        return TACOperands.isNumericLiteral(s) && Double.parseDouble(s) == 0.0;
    }

    private static boolean isOne(String s) {
        return TACOperands.isNumericLiteral(s) && Double.parseDouble(s) == 1.0;
    }

    // ------------------------------------------------------------------ dead-code elimination

    private List<TACInstruction> eliminateDeadCode(List<TACInstruction> input) {
        List<TACInstruction> code = new ArrayList<>(input);
        boolean changed = true;
        while (changed) {
            changed = false;
            Set<String> used = new HashSet<>();
            for (TACInstruction instr : code) {
                used.addAll(TACOperands.names(instr.getArg1()));
                used.addAll(TACOperands.names(instr.getArg2()));
            }
            List<TACInstruction> kept = new ArrayList<>();
            for (TACInstruction instr : code) {
                if (isPureComputation(instr)
                        && TACOperands.isTemp(instr.getResult())
                        && !used.contains(instr.getResult())) {
                    appliedOptimizations.add("Dead-code elimination: removed '" + instr
                            + "' (" + instr.getResult() + " is never used)");
                    changed = true;
                } else {
                    kept.add(instr);
                }
            }
            code = kept;
        }
        return code;
    }

    /** Instructions with no side effects other than defining their result. */
    private static boolean isPureComputation(TACInstruction instr) {
        String op = instr.getOpcode();
        return TACInstruction.isArithmetic(op) || "NEG".equals(op) || "ASSIGN".equals(op);
    }

    private void log(String technique, TACInstruction before, TACInstruction after) {
        appliedOptimizations.add(technique + ": " + before + "  =>  " + after);
    }

    // ------------------------------------------------------------------ reporting

    /** Human-readable log of every optimization applied by the last {@link #optimize} call. */
    public List<String> getAppliedOptimizations() {
        return new ArrayList<>(appliedOptimizations);
    }

    public List<TACInstruction> getOriginalInstructions() {
        return new ArrayList<>(originalInstructions);
    }

    public List<TACInstruction> getBeforeAfterComparison(List<TACInstruction> optimized) {
        List<TACInstruction> comparison = new ArrayList<>(originalInstructions);
        comparison.add(new TACInstruction("=== OPTIMIZED ===", "", "", ""));
        if (optimized != null) {
            comparison.addAll(optimized);
        }
        return comparison;
    }
}
