-- Invalid Test Case I3: Undeclared table and undeclared column
CREATE TABLE Students (id INT, name TEXT, marks INT);

SELECT age FROM Students;
SELECT name FROM Teachers;
