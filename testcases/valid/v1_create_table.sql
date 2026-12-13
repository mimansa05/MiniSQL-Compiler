-- TEST: V1
-- DESCRIPTION: Valid CREATE TABLE with all four data types
-- EXPECT: VALID
CREATE TABLE Students (
    id INT,
    name TEXT,
    gpa FLOAT,
    active BOOLEAN
);
