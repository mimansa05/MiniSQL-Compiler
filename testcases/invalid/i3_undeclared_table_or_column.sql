-- TEST: I3
-- DESCRIPTION: SELECT of an undeclared column and an undeclared table
-- EXPECT: SEMANTIC
-- EXPECT-ERROR: Column 'age' is not declared in table 'Students'
-- EXPECT-ERROR: Table 'Teachers' is not declared
CREATE TABLE Students (id INT, name TEXT, marks INT);

SELECT age FROM Students;
SELECT name FROM Teachers;
