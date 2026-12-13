-- TEST: V3
-- DESCRIPTION: Valid SELECT of named columns and SELECT * from a declared table
-- EXPECT: VALID
CREATE TABLE Students (id INT, name TEXT, marks INT);

SELECT name, marks FROM Students;
select * from Students;   -- keywords are case-insensitive
