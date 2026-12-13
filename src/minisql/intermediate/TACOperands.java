package minisql.intermediate;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Helpers for reading TAC operands. Some TAC arguments are composite strings
 * (a FILTER condition such as {@code marks > t1}, or an INSERT value list such as
 * {@code 1, 'Aman', t2}), so these helpers work token by token and never look
 * inside quoted string literals.
 */
public final class TACOperands {

    private static final Pattern TEMP = Pattern.compile("t\\d+");
    private static final Pattern INT = Pattern.compile("-?\\d+");
    private static final Pattern FLOAT = Pattern.compile("-?\\d+\\.\\d+(E-?\\d+)?");

    private TACOperands() {
    }

    /** True for compiler temporaries such as {@code t1}, {@code t42}. */
    public static boolean isTemp(String operand) {
        return operand != null && TEMP.matcher(operand).matches();
    }

    public static boolean isIntLiteral(String operand) {
        return operand != null && INT.matcher(operand).matches();
    }

    public static boolean isFloatLiteral(String operand) {
        return operand != null && FLOAT.matcher(operand).matches();
    }

    public static boolean isNumericLiteral(String operand) {
        return isIntLiteral(operand) || isFloatLiteral(operand);
    }

    public static boolean isStringLiteral(String operand) {
        return operand != null && operand.length() >= 2
                && operand.startsWith("'") && operand.endsWith("'");
    }

    public static boolean isBooleanLiteral(String operand) {
        return "TRUE".equals(operand) || "FALSE".equals(operand);
    }

    public static boolean isLiteral(String operand) {
        return isNumericLiteral(operand) || isStringLiteral(operand) || isBooleanLiteral(operand);
    }

    /**
     * Replaces every identifier in {@code text} that is a key of {@code replacements}
     * with its mapped value. Quoted strings are copied unchanged.
     */
    public static String replaceNames(String text, Map<String, String> replacements) {
        if (text == null || text.isEmpty() || replacements.isEmpty()) {
            return text == null ? "" : text;
        }
        StringBuilder out = new StringBuilder();
        int i = 0;
        while (i < text.length()) {
            char c = text.charAt(i);
            if (c == '\'') {
                int end = text.indexOf('\'', i + 1);
                end = end < 0 ? text.length() : end + 1;
                out.append(text, i, end);
                i = end;
            } else if (Character.isLetter(c) || c == '_') {
                int end = i;
                while (end < text.length()
                        && (Character.isLetterOrDigit(text.charAt(end)) || text.charAt(end) == '_')) {
                    end++;
                }
                String name = text.substring(i, end);
                out.append(replacements.getOrDefault(name, name));
                i = end;
            } else {
                out.append(c);
                i++;
            }
        }
        return out.toString();
    }

    /** Returns every identifier (column names and temporaries) mentioned in {@code text}. */
    public static Set<String> names(String text) {
        Set<String> result = new LinkedHashSet<>();
        if (text == null) {
            return result;
        }
        int i = 0;
        while (i < text.length()) {
            char c = text.charAt(i);
            if (c == '\'') {
                int end = text.indexOf('\'', i + 1);
                i = end < 0 ? text.length() : end + 1;
            } else if (Character.isLetter(c) || c == '_') {
                int end = i;
                while (end < text.length()
                        && (Character.isLetterOrDigit(text.charAt(end)) || text.charAt(end) == '_')) {
                    end++;
                }
                result.add(text.substring(i, end));
                i = end;
            } else {
                i++;
            }
        }
        return result;
    }

    /**
     * Splits {@code text} on {@code separator} characters that are outside quotes,
     * trimming each part. Used for INSERT value lists and FILTER conditions.
     */
    public static List<String> split(String text, char separator) {
        List<String> parts = new ArrayList<>();
        if (text == null || text.trim().isEmpty()) {
            return parts;
        }
        StringBuilder current = new StringBuilder();
        boolean inQuote = false;
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c == '\'') {
                inQuote = !inQuote;
            }
            if (c == separator && !inQuote) {
                if (current.toString().trim().length() > 0) {
                    parts.add(current.toString().trim());
                }
                current.setLength(0);
            } else {
                current.append(c);
            }
        }
        if (current.toString().trim().length() > 0) {
            parts.add(current.toString().trim());
        }
        return parts;
    }
}
