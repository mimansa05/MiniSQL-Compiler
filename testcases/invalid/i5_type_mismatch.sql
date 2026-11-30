-- Invalid Test Case I5: Type mismatch in INSERT, UPDATE, and WHERE
CREATE TABLE Students (id INT, name TEXT, marks INT);

INSERT INTO Students VALUES ('Aman', 'Riya', 90);
UPDATE Students SET marks = TRUE WHERE id = 1;
SELECT name FROM Students WHERE name > 10;
