-- TEST: V5
-- DESCRIPTION: Valid UPDATE and DELETE with WHERE conditions
-- EXPECT: VALID
CREATE TABLE Students (id INT, name TEXT, marks INT, active BOOLEAN);

UPDATE Students SET marks = marks + 5, active = TRUE WHERE id = 1;
DELETE FROM Students WHERE marks < 35;
