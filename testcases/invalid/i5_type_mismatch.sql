-- TEST: I5
-- DESCRIPTION: Type mismatch in INSERT, UPDATE SET and WHERE
-- EXPECT: SEMANTIC
-- EXPECT-ERROR: Type mismatch for column 'id'
-- EXPECT-ERROR: Type mismatch in SET for column 'marks'
-- EXPECT-ERROR: requires numeric operands, found TEXT and INT
CREATE TABLE Students (id INT, name TEXT, marks INT);

INSERT INTO Students VALUES ('Aman', 'Riya', 90);
UPDATE Students SET marks = TRUE WHERE id = 1;
SELECT name FROM Students WHERE name > 10;
