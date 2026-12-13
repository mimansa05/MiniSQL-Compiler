-- TEST: V2
-- DESCRIPTION: Valid INSERT with matching value count and types (INT widens to FLOAT)
-- EXPECT: VALID
CREATE TABLE Students (id INT, name TEXT, gpa FLOAT, active BOOLEAN);

INSERT INTO Students VALUES (1, 'Aman', 8.5, TRUE);
INSERT INTO Students VALUES (2, 'Riya', 9, FALSE);   -- 9 is INT, accepted for FLOAT column
INSERT INTO Students VALUES (-3, 'Kabir', -7.25, TRUE);
