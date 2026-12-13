-- TEST: I1
-- DESCRIPTION: Unknown character in query is a lexical error
-- EXPECT: LEXICAL
-- EXPECT-ERROR: Lexical error: invalid character '@' at line 7, column 8
CREATE TABLE Students (id INT, name TEXT);

SELECT @name FROM Students;
