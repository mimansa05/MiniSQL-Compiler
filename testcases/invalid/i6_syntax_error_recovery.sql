-- TEST: I6
-- DESCRIPTION: Several syntax errors reported in one run (panic-mode recovery)
-- EXPECT: SYNTAX
-- EXPECT-ERROR: expected 'INTO' after INSERT
-- EXPECT-ERROR: expected a data type (INT, FLOAT, TEXT or BOOLEAN) for column 'name'
-- EXPECT-ERROR: expected ';' at the end of SELECT statement
INSERT Students VALUES (1, 'Aman');
CREATE TABLE Teachers (id INT, name);
SELECT id FROM Teachers WHERE id = 1
DELETE FROM Teachers WHERE id = 2;
