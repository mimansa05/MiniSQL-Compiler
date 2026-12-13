-- TEST: V7
-- DESCRIPTION: All five core statements (CREATE, INSERT, SELECT, UPDATE, DELETE) in one program
-- EXPECT: VALID
CREATE TABLE Students (
    id INT,
    name TEXT,
    marks INT,
    gpa FLOAT,
    active BOOLEAN
);

INSERT INTO Students VALUES (1, 'Aman', 90, 8.5, TRUE);

SELECT name, marks FROM Students;

SELECT * FROM Students WHERE marks > 40 + 40;

UPDATE Students SET marks = marks + 5 WHERE id = 1;

DELETE FROM Students WHERE active = FALSE;
