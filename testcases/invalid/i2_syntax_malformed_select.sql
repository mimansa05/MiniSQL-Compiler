-- TEST: I2
-- DESCRIPTION: Malformed SELECT (missing column list) is a syntax error
-- EXPECT: SYNTAX
-- EXPECT-ERROR: Syntax error: expected a column name or '*' after SELECT, but found 'FROM' at line 7, column 8
CREATE TABLE Students (id INT, name TEXT);

SELECT FROM Students;
