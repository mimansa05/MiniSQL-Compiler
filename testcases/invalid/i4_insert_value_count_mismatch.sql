-- TEST: I4
-- DESCRIPTION: INSERT with the wrong number of values
-- EXPECT: SEMANTIC
-- EXPECT-ERROR: expects 3 value(s), but found 2
CREATE TABLE Students (id INT, name TEXT, marks INT);

INSERT INTO Students VALUES (1, 'Aman');
