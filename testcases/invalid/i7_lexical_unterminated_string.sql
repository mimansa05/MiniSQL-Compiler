-- TEST: I7
-- DESCRIPTION: String literal without a closing quote is a lexical error
-- EXPECT: LEXICAL
-- EXPECT-ERROR: unterminated string literal at line 6, column 33
CREATE TABLE Students (id INT, name TEXT);
INSERT INTO Students VALUES (1, 'Aman);
