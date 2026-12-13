-- TEST: V4
-- DESCRIPTION: Valid SELECT with WHERE; AST and TAC generated, 40 + 40 folded to 80
-- EXPECT: VALID
CREATE TABLE Students (id INT, name TEXT, marks INT);

SELECT name FROM Students WHERE marks > 40 + 40;
SELECT id, name FROM Students WHERE name = 'Aman';
SELECT * FROM Students WHERE marks <= 100;
