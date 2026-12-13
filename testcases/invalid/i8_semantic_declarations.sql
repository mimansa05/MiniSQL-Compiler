-- TEST: I8
-- DESCRIPTION: Duplicate table, duplicate column, UPDATE/DELETE without WHERE
-- EXPECT: SEMANTIC
-- EXPECT-ERROR: Duplicate column 'id' in table 'Courses'
-- EXPECT-ERROR: Table 'Students' is already declared
-- EXPECT-ERROR: UPDATE statement on table 'Students' requires a WHERE condition
-- EXPECT-ERROR: DELETE statement on table 'Students' requires a WHERE condition
CREATE TABLE Students (id INT, name TEXT);
CREATE TABLE Students (id INT);
CREATE TABLE Courses (id INT, title TEXT, id FLOAT);
UPDATE Students SET name = 'X';
DELETE FROM Students;
