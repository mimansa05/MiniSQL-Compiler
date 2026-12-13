-- TEST: V6
-- DESCRIPTION: Optimization showcase: folding, algebraic simplification, copy propagation, dead code
-- EXPECT: VALID
CREATE TABLE Products (id INT, price FLOAT, stock INT);

INSERT INTO Products VALUES (1, 2.5 * 4, 10 * 3 - 5);           -- constant folding in VALUES
SELECT id FROM Products WHERE stock * 1 >= (2 + 3) * 4;         -- x * 1 => x, (2 + 3) * 4 => 20
UPDATE Products SET price = price + 0 WHERE id = -(5 - 6);      -- x + 0 => x, -(5 - 6) => 1
UPDATE Products SET stock = stock / 2 WHERE id = 7 / 2;         -- integer division: 7 / 2 => 3
