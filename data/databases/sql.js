/* Dev Recall — SQL Queries interview cheat sheet.
   Sources consulted: PostgreSQL documentation (queries, window functions, WITH queries,
   materialized views, CREATE PROCEDURE), SQLite documentation (SELECT, window functions,
   lang_with, foreign keys), MySQL 8.x reference manual, and common question lists
   (GeeksforGeeks, InterviewBit, LeetCode SQL 50, roadmap.sh). Written in our own words.
   Every snippet with `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "sql",
  module: "databases",
  title: "SQL Queries",
  sub: "Joins, grouping, subqueries, CTEs, window functions and the classic puzzles",
  lang: "sql",
  intro: "SQL rounds test two things: do you understand **how a query is evaluated** (logical order, NULL logic, join semantics), and can you **write the classic queries** on a whiteboard (Nth highest salary, top-N per group, duplicates, gaps and islands). Every runnable snippet here uses **SQLite** and shows its real output; the text calls out where PostgreSQL and MySQL differ. Read the 15-minute revision first, then switch to **Quiz** mode and write each query by hand before checking.",
  quick: [
    "Sublanguages: **DDL** (`CREATE ALTER DROP TRUNCATE`), **DML** (`INSERT UPDATE DELETE MERGE`, often `SELECT` too, or DQL), **DCL** (`GRANT REVOKE`), **TCL** (`BEGIN COMMIT ROLLBACK SAVEPOINT`).",
    "Logical order: `FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT`. That is why a `SELECT` alias is not visible in `WHERE` but is visible in `ORDER BY`.",
    "`WHERE` filters **rows before grouping** and cannot use aggregates. `HAVING` filters **groups after grouping** and can.",
    "Any comparison with `NULL` is **UNKNOWN**, and `WHERE` keeps only TRUE rows. Use `IS NULL`, `IS NOT NULL`, `COALESCE`, `IS DISTINCT FROM`.",
    "`COUNT(*)` counts rows; `COUNT(col)` skips NULLs; `COUNT(DISTINCT col)` counts unique non-NULL values. `SUM/AVG/MIN/MAX` ignore NULLs.",
    "`INNER JOIN` keeps matches only; `LEFT JOIN` keeps every left row (NULLs when no match); `FULL JOIN` keeps both sides; `CROSS JOIN` is the Cartesian product.",
    "A condition on the right table in `WHERE` turns a `LEFT JOIN` into an inner join. Put it in the `ON` clause instead.",
    "Semi-join = `EXISTS`/`IN`; anti-join = `NOT EXISTS` or `LEFT JOIN ... WHERE r.id IS NULL`. **`NOT IN` returns nothing if the subquery has a NULL.**",
    "`UNION` removes duplicates (sort/hash cost); `UNION ALL` keeps them and is faster. `INTERSECT` = in both; `EXCEPT` (`MINUS` in Oracle) = in first, not in second.",
    "A **correlated subquery** references the outer row and logically runs per row; a non-correlated one runs once.",
    "A **CTE** (`WITH`) names a subquery for readability; `WITH RECURSIVE` = anchor `UNION ALL` recursive part, used for trees and series.",
    "Window functions compute over related rows **without collapsing** them: `fn() OVER (PARTITION BY ... ORDER BY ... frame)`. They run after `HAVING`, so filter them in an outer query.",
    "`ROW_NUMBER` 1,2,3,4 · `RANK` 1,2,2,4 · `DENSE_RANK` 1,2,2,3. Use `DENSE_RANK` for 'Nth highest distinct salary'.",
    "With `ORDER BY` and no frame, the default frame is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, so ties share a running total. Use `ROWS` for a strict row-by-row sum.",
    "`DELETE` removes chosen rows (logged, fires triggers); `TRUNCATE` empties the table fast (DDL, resets identity); `DROP` removes the table itself.",
    "A view is a stored query (no data). A **materialized view** stores the result and must be refreshed (`REFRESH MATERIALIZED VIEW` in PostgreSQL; MySQL and SQLite have none)."
  ],
  groups: [
    {
      g: "Query foundations",
      items: [
        {
          id: "sublanguages", t: "SQL sublanguages: DDL, DML, DCL, TCL", level: "basic",
          tldr: "SQL commands fall into families: define structure, change data, control access and control transactions.",
          points: [
            "**DDL** (Data Definition) changes the schema: `CREATE`, `ALTER`, `DROP`, `TRUNCATE`, `RENAME`, `COMMENT`.",
            "**DML** (Data Manipulation) changes rows: `INSERT`, `UPDATE`, `DELETE`, `MERGE`/upsert. Many books put `SELECT` here; others call it **DQL** (Data Query).",
            "**DCL** (Data Control) handles permissions: `GRANT` and `REVOKE`.",
            "**TCL** (Transaction Control) groups statements into atomic units: `BEGIN`/`START TRANSACTION`, `COMMIT`, `ROLLBACK`, `SAVEPOINT`, `ROLLBACK TO`.",
            "In **PostgreSQL** and SQLite, DDL is transactional (you can roll back a `CREATE TABLE`). In **MySQL/Oracle**, most DDL causes an **implicit commit**."
          ],
          table: {
            title: "The four (or five) families",
            head: ["Family", "Commands", "Auto-commit behaviour"],
            rows: [
              ["DDL", "`CREATE ALTER DROP TRUNCATE`", "Implicit commit in MySQL/Oracle; transactional in PostgreSQL/SQLite"],
              ["DML", "`INSERT UPDATE DELETE MERGE`", "Part of the current transaction; can be rolled back"],
              ["DQL", "`SELECT`", "Reads only (except `SELECT ... FOR UPDATE` takes locks)"],
              ["DCL", "`GRANT REVOKE`", "Implicit commit in MySQL/Oracle"],
              ["TCL", "`BEGIN COMMIT ROLLBACK SAVEPOINT`", "Controls the transaction itself"]
            ]
          },
          code: {
            title: "DDL + DML + TCL with a savepoint",
            src: `CREATE TABLE account (id INTEGER PRIMARY KEY, owner TEXT, balance INT);
INSERT INTO account (owner, balance) VALUES ('asha', 100), ('ben', 50);

BEGIN;
UPDATE account SET balance = balance - 30 WHERE owner = 'asha';
UPDATE account SET balance = balance + 30 WHERE owner = 'ben';
SAVEPOINT before_bonus;
UPDATE account SET balance = balance + 1000 WHERE owner = 'ben';
ROLLBACK TO before_bonus;   -- undo only the bonus
COMMIT;

SELECT owner, balance FROM account;`,
            out: `owner  balance
-----  -------
asha   70     
ben    80`
          },
          tips: [
            "`TRUNCATE` is DDL even though it 'deletes data'. That is the reason it behaves differently from `DELETE` (see the DELETE vs TRUNCATE section).",
            "SQLite has no `GRANT`/`REVOKE`: it is an embedded file database, so access control is done by file permissions."
          ],
          qa: [
            ["What are DDL, DML, DCL and TCL?", "**DDL** defines structure (`CREATE`, `ALTER`, `DROP`, `TRUNCATE`). **DML** changes data (`INSERT`, `UPDATE`, `DELETE`). **DCL** manages permissions (`GRANT`, `REVOKE`). **TCL** manages transactions (`COMMIT`, `ROLLBACK`, `SAVEPOINT`).\nSome people also list **DQL** for `SELECT`."],
            ["Can you roll back a DDL statement?", "It depends on the database. **PostgreSQL** and SQLite run DDL inside transactions, so `ROLLBACK` undoes a `CREATE` or `ALTER`. **MySQL** and Oracle issue an implicit commit before and after most DDL, so it cannot be rolled back and it also commits your pending DML."],
            ["What is a savepoint?", "A **savepoint** is a named marker inside a transaction. `ROLLBACK TO name` undoes work done after the marker but keeps the transaction and the earlier work alive. Useful for 'try this step, undo only it if it fails'."]
          ]
        },
        {
          id: "logical-order", t: "SELECT logical execution order", level: "basic",
          tldr: "SQL is written SELECT-first but evaluated FROM-first; this order explains most 'why can't I use that alias' errors.",
          points: [
            "Logical order: **FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT (incl. window functions) → DISTINCT → ORDER BY → LIMIT/OFFSET**.",
            "Each step sees only what earlier steps produced. So `WHERE` cannot use a `SELECT` alias or an aggregate, but `ORDER BY` can use both.",
            "Window functions are computed in the `SELECT` step, after `HAVING`. So you cannot filter on them in `WHERE`; wrap the query in a subquery or CTE.",
            "This is a **logical** model. The optimizer may reorder physically (push filters down, use an index to avoid a sort) as long as the result is the same.",
            "Dialect leniency: SQLite and MySQL accept a `SELECT` alias in `HAVING` (and SQLite even in `WHERE`); PostgreSQL rejects both but allows aliases in `GROUP BY` and `ORDER BY`."
          ],
          code: {
            title: "Alias usable in ORDER BY, aggregate filter in HAVING",
            src: `CREATE TABLE orders (id INT, customer TEXT, amount INT);
INSERT INTO orders VALUES (1,'asha',120),(2,'ben',40),(3,'asha',80),
                          (4,'chen',300),(5,'ben',30),(6,'dev',15);

SELECT customer, SUM(amount) AS total        -- 5. SELECT
FROM orders                                  -- 1. FROM
WHERE amount > 20                            -- 2. WHERE   (row filter)
GROUP BY customer                            -- 3. GROUP BY
HAVING SUM(amount) > 50                      -- 4. HAVING  (group filter)
ORDER BY total DESC                          -- 6. ORDER BY (alias ok)
LIMIT 2;                                     -- 7. LIMIT`,
            out: `customer  total
--------  -----
chen      300  
asha      200`
          },
          tips: [
            "Write the alias in `ORDER BY`, but repeat the expression in `WHERE`/`HAVING` if you want portable SQL.",
            "`ORDER BY 2` (column position) works everywhere but breaks silently when someone reorders the select list."
          ],
          qa: [
            ["What is the logical order of execution of a SELECT?", "**FROM** (and joins) → **WHERE** → **GROUP BY** → **HAVING** → **SELECT** (expressions, window functions) → **DISTINCT** → **ORDER BY** → **LIMIT/OFFSET**.\nThe engine can physically do things differently, but the result must match this model."],
            ["Why can't I use a column alias in WHERE?", "Because `WHERE` is evaluated **before** `SELECT`, so the alias does not exist yet. Repeat the expression, or compute it in a subquery/CTE and filter outside. `ORDER BY` runs after `SELECT`, so the alias works there."],
            ["How do you filter on a window function result?", "Compute it in a **subquery or CTE**, then filter in the outer query: `WITH r AS (SELECT *, ROW_NUMBER() OVER (...) rn FROM t) SELECT * FROM r WHERE rn = 1`. Some warehouses (Snowflake, BigQuery, DuckDB) add `QUALIFY` for this, but PostgreSQL, MySQL and SQLite do not."]
          ],
          hood: {
            impl: "The parser builds a tree that the planner evaluates bottom-up: the FROM tree feeds filters, then grouping, then projection and sorting.",
            diagram: `  written order               logical evaluation order
  ─────────────               ──────────────────────────
  SELECT ...    ─┐            ┌──────────────────────────┐
  FROM ...       │            │ 1  FROM / JOIN   rows    │
  WHERE ...      │            │ 2  WHERE         rows    │
  GROUP BY ...   ├──────────▶ │ 3  GROUP BY      buckets │
  HAVING ...     │            │ 4  HAVING        groups  │
  ORDER BY ...   │            │ 5  SELECT + windows      │
  LIMIT ...     ─┘            │ 6  DISTINCT              │
                              │ 7  ORDER BY              │
                              │ 8  LIMIT / OFFSET        │
                              └──────────────────────────┘`,
            points: [
              "**Predicate pushdown**: the planner moves `WHERE` filters as close to the table scan as possible, even into a view or subquery.",
              "An index on the `ORDER BY` columns lets the engine skip the sort step and stop early with `LIMIT` (a 'top-N' plan).",
              "`EXPLAIN` (SQLite: `EXPLAIN QUERY PLAN`; PostgreSQL: `EXPLAIN ANALYZE`) shows the physical plan the optimizer chose."
            ]
          }
        },
        {
          id: "where-having", t: "WHERE vs HAVING", level: "basic",
          tldr: "WHERE filters individual rows before grouping; HAVING filters whole groups after aggregation.",
          points: [
            "`WHERE` runs before `GROUP BY`, so it **cannot** reference aggregates like `SUM(x)`.",
            "`HAVING` runs after `GROUP BY`, so it filters on aggregates: `HAVING COUNT(*) > 1`.",
            "Put non-aggregate conditions in `WHERE`: fewer rows reach the grouping step, which is cheaper.",
            "`HAVING` without `GROUP BY` treats the whole table as one group (returns one row or zero rows).",
            "A row filter in `HAVING` (e.g. `HAVING dept = 'IT'`) works only if the column is grouped, and it is slower than `WHERE`."
          ],
          table: {
            head: ["", "WHERE", "HAVING"],
            rows: [
              ["Filters", "Rows", "Groups"],
              ["Runs", "Before GROUP BY", "After GROUP BY"],
              ["Aggregates allowed", "No", "Yes"],
              ["Works without GROUP BY", "Yes", "Yes (whole table = one group)"],
              ["Usable in UPDATE/DELETE", "Yes", "No"]
            ]
          },
          code: {
            src: `CREATE TABLE emp (name TEXT, dept TEXT, salary INT);
INSERT INTO emp VALUES ('a','IT',90),('b','IT',70),('c','HR',50),
                       ('d','HR',45),('e','Ops',60),('f','IT',20);

-- Departments whose average salary of people earning > 30 is above 55
SELECT dept, COUNT(*) AS n, AVG(salary) AS avg_sal
FROM emp
WHERE salary > 30          -- drops 'f' before grouping
GROUP BY dept
HAVING AVG(salary) > 55    -- drops HR after grouping
ORDER BY dept;`,
            out: `dept  n  avg_sal
----  -  -------
IT    2  80.0   
Ops   1  60.0`
          },
          tips: [
            "Error 'aggregate functions are not allowed in WHERE' means move that condition to `HAVING`.",
            "Moving a `WHERE` filter into `HAVING` can change the result: aggregates are then computed over rows you meant to exclude."
          ],
          qa: [
            ["Difference between WHERE and HAVING?", "**WHERE** filters rows before grouping and cannot use aggregate functions. **HAVING** filters groups after `GROUP BY` and is where you put conditions like `COUNT(*) > 5`.\nRule of thumb: if the condition is about a single row, use `WHERE`; if it is about a group total, use `HAVING`."],
            ["Can you use HAVING without GROUP BY?", "Yes. The whole result is treated as **one group**. `SELECT COUNT(*) FROM t HAVING COUNT(*) > 100` returns one row if the table has more than 100 rows, otherwise no rows."],
            ["Which is faster?", "For a condition that could go in either, **WHERE** is faster because it shrinks the input before the expensive grouping step and can use indexes. Many optimizers move such conditions automatically, but don't rely on it."]
          ]
        },
        {
          id: "nulls", t: "NULL semantics, COALESCE & three-valued logic", level: "basic",
          tldr: "NULL means 'unknown'; comparisons with it yield UNKNOWN, and WHERE keeps only TRUE rows.",
          points: [
            "SQL uses **three-valued logic**: TRUE, FALSE, UNKNOWN. `NULL = NULL` is UNKNOWN, not TRUE.",
            "`WHERE` and `ON` keep only TRUE rows; `CHECK` constraints reject only FALSE (UNKNOWN passes).",
            "Test with `IS NULL` / `IS NOT NULL`. Null-safe equality: `IS NOT DISTINCT FROM` (PostgreSQL, SQLite 3.39+), `<=>` (MySQL), `IS` (SQLite).",
            "`COALESCE(a, b, c)` returns the first non-NULL argument (standard). `IFNULL`/`ISNULL`/`NVL` are 2-argument dialect versions. `NULLIF(a, b)` returns NULL when `a = b`, handy to avoid division by zero.",
            "Arithmetic and string concatenation with NULL give NULL: `1 + NULL`, `'a' || NULL`. (MySQL `CONCAT` also gives NULL; `CONCAT_WS` skips NULLs.)",
            "Aggregates ignore NULLs, except `COUNT(*)`. `GROUP BY`, `DISTINCT` and set operators treat all NULLs as **one** group.",
            "Sort position differs: PostgreSQL puts NULLs **last** in ascending order; MySQL and SQLite put them **first**. Use `NULLS FIRST/LAST` (PostgreSQL, SQLite 3.30+) or `ORDER BY col IS NULL, col` in MySQL."
          ],
          table: {
            title: "Three-valued logic (U = UNKNOWN)",
            head: ["Expression", "Result", "Why"],
            rows: [
              ["`NULL = NULL`", "U", "Unknown equals unknown is unknown"],
              ["`TRUE AND U`", "U", "Depends on the unknown"],
              ["`FALSE AND U`", "FALSE", "FALSE wins regardless"],
              ["`TRUE OR U`", "TRUE", "TRUE wins regardless"],
              ["`NOT U`", "U", "Negating unknown is still unknown"],
              ["`x NOT IN (1, NULL)`", "FALSE or U", "Never TRUE, so no rows"]
            ]
          },
          code: {
            src: `CREATE TABLE p (name TEXT, bonus INT, phone TEXT);
INSERT INTO p VALUES ('asha', 100, '555'), ('ben', NULL, NULL), ('chen', 0, '777');

SELECT NULL = NULL AS eq, NULL IS NULL AS is_null, 1 + NULL AS plus,
       COALESCE(NULL, NULL, 'x') AS coal, NULLIF(5, 5) AS nullif_;

SELECT COUNT(*) AS rows_, COUNT(bonus) AS with_bonus,
       SUM(bonus) AS total, AVG(bonus) AS avg_skips_null,
       AVG(COALESCE(bonus, 0)) AS avg_as_zero
FROM p;

SELECT name, COALESCE(phone, 'n/a') AS phone,
       100 / NULLIF(bonus, 0) AS safe_div
FROM p WHERE bonus <> 100 OR bonus IS NULL;`,
            out: `eq  is_null  plus  coal  nullif_
--  -------  ----  ----  -------
    1              x            
rows_  with_bonus  total  avg_skips_null  avg_as_zero     
-----  ----------  -----  --------------  ----------------
3      2           100    50.0            33.3333333333333
name  phone  safe_div
----  -----  --------
ben   n/a            
chen  777`
          },
          tips: [
            "`WHERE col <> 'x'` silently drops rows where `col` is NULL. Add `OR col IS NULL` if you want them.",
            "`AVG(col)` divides by the count of non-NULL values. If NULL should mean 0, use `AVG(COALESCE(col, 0))`.",
            "A `UNIQUE` column can hold many NULLs in PostgreSQL, MySQL and SQLite (PostgreSQL 15+ offers `NULLS NOT DISTINCT`). SQL Server allows only one."
          ],
          qa: [
            ["Why does `WHERE col = NULL` return no rows?", "Because any comparison with NULL yields **UNKNOWN**, and `WHERE` only keeps TRUE rows. Use `col IS NULL`."],
            ["Difference between COALESCE and ISNULL/IFNULL/NVL?", "**COALESCE** is ANSI standard, takes any number of arguments and returns the first non-NULL. `IFNULL` (MySQL/SQLite), `ISNULL` (SQL Server) and `NVL` (Oracle) take exactly two and are vendor specific. In SQL Server, `ISNULL` also uses the first argument's type, which can truncate."],
            ["COUNT(*) vs COUNT(col) vs COUNT(1)?", "`COUNT(*)` counts **all rows**. `COUNT(col)` counts rows where `col` **is not NULL**. `COUNT(1)` is the same as `COUNT(*)`; there is no performance difference in modern engines.\n`COUNT(DISTINCT col)` counts unique non-NULL values."],
            ["How do NULLs behave in GROUP BY and DISTINCT?", "They are treated as **equal to each other** for grouping, so all NULLs land in one group and `DISTINCT` keeps one NULL. This is different from `=` comparison, where NULL is never equal to NULL."]
          ]
        },
        {
          id: "distinct-order-limit", t: "DISTINCT, ORDER BY, LIMIT/OFFSET & pagination", level: "basic",
          tldr: "DISTINCT removes duplicate result rows, ORDER BY is the only guarantee of order, LIMIT/OFFSET slices the result.",
          points: [
            "`DISTINCT` applies to the **whole selected row**, not one column. `SELECT DISTINCT a, b` dedupes on the pair.",
            "Without `ORDER BY` the row order is **undefined**, even if it looks stable today.",
            "`ORDER BY` sorts by several keys, each with `ASC`/`DESC`; it can use aliases and expressions.",
            "Row limiting differs by dialect: `LIMIT n OFFSET m` (PostgreSQL, MySQL, SQLite), `FETCH FIRST n ROWS ONLY` (standard, PostgreSQL, Oracle 12c+), `TOP n` (SQL Server).",
            "`OFFSET` pagination gets slower for deep pages (the engine still reads and throws away the skipped rows) and can skip/duplicate rows when data changes.",
            "**Keyset (seek) pagination**: remember the last key and ask for `WHERE id > :last ORDER BY id LIMIT n`. It uses the index and stays fast."
          ],
          table: {
            head: ["Need", "PostgreSQL", "MySQL", "SQLite"],
            rows: [
              ["First 10 rows", "`LIMIT 10` or `FETCH FIRST 10 ROWS ONLY`", "`LIMIT 10`", "`LIMIT 10`"],
              ["Rows 21–30", "`LIMIT 10 OFFSET 20`", "`LIMIT 20, 10` or `LIMIT 10 OFFSET 20`", "`LIMIT 10 OFFSET 20`"],
              ["Ties at the cut-off", "`FETCH FIRST 3 ROWS WITH TIES`", "Use `RANK()`", "Use `RANK()`"],
              ["NULLs last", "Default for ASC", "`ORDER BY c IS NULL, c`", "`NULLS LAST`"],
              ["Distinct on some cols", "`DISTINCT ON (a)`", "Use `ROW_NUMBER()`", "Use `ROW_NUMBER()`"]
            ]
          },
          code: [
            {
              title: "DISTINCT on the whole row, NULL ordering",
              src: `CREATE TABLE t (city TEXT, team TEXT);
INSERT INTO t VALUES ('Pune','A'),('Pune','A'),('Pune','B'),(NULL,'C'),('Delhi','A');

SELECT DISTINCT city, team FROM t ORDER BY city NULLS LAST, team;
SELECT COUNT(DISTINCT city) AS cities FROM t;`,
              out: `city   team
-----  ----
Delhi  A   
Pune   A   
Pune   B   
       C   
cities
------
2`
            },
            {
              title: "OFFSET vs keyset pagination",
              src: `CREATE TABLE post (id INTEGER PRIMARY KEY, title TEXT);
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 9)
INSERT INTO post SELECT i, 'post ' || i FROM n;

-- page 2 with OFFSET (reads and discards 3 rows)
SELECT id, title FROM post ORDER BY id LIMIT 3 OFFSET 3;

-- page after id 6 with keyset (index seek, no discarded rows)
SELECT id, title FROM post WHERE id > 6 ORDER BY id LIMIT 3;`,
              out: `id  title 
--  ------
4   post 4
5   post 5
6   post 6
id  title 
--  ------
7   post 7
8   post 8
9   post 9`
            }
          ],
          tips: [
            "`SELECT DISTINCT` used to 'fix' duplicate rows from a join usually hides a wrong join condition. Find the real cause.",
            "With `ORDER BY` on a non-unique column, add a unique tie-breaker (`ORDER BY created_at, id`) or pages can overlap."
          ],
          qa: [
            ["Does DISTINCT apply to one column or all?", "To **all selected columns together**. `SELECT DISTINCT a, b` removes rows where both `a` and `b` repeat. For 'one row per a' use `GROUP BY a` with aggregates, `DISTINCT ON (a)` in PostgreSQL, or `ROW_NUMBER()`."],
            ["Is the order of rows guaranteed without ORDER BY?", "No. Without `ORDER BY` the order is **undefined**. It depends on the plan (index scan, hash join, parallelism) and can change after an upgrade or a statistics update."],
            ["Why is OFFSET pagination slow and what's the alternative?", "For `OFFSET 100000` the engine must produce and throw away 100,000 rows. Cost grows with page depth, and concurrent inserts shift pages.\n**Keyset pagination** filters by the last seen key (`WHERE (created_at, id) > (:ts, :id) ORDER BY created_at, id LIMIT 20`). It is an index range scan and stays fast, but you cannot jump to an arbitrary page number."],
          ]
        }
      ]
    },
    {
      g: "Joins & set operations",
      items: [
        {
          id: "joins", t: "JOIN types: inner, outer, self, cross", level: "basic",
          tldr: "A join pairs rows from two tables by a condition; the type decides what happens to rows without a match.",
          points: [
            "**INNER JOIN**: only rows that match on both sides.",
            "**LEFT (OUTER) JOIN**: every left row; right columns are NULL when there is no match. **RIGHT JOIN** is the mirror image.",
            "**FULL (OUTER) JOIN**: every row from both sides. MySQL has no `FULL JOIN`; emulate with `LEFT JOIN ... UNION ... RIGHT JOIN`. SQLite supports `RIGHT`/`FULL` since 3.39.",
            "**CROSS JOIN**: Cartesian product, `m × n` rows. Useful to build combinations (sizes × colours, users × dates).",
            "**SELF JOIN**: a table joined to itself with two aliases, e.g. employee ↔ manager in one table.",
            "If the join key is not unique on one side, rows **multiply** (fan-out). Summing after such a join double-counts.",
            "`NATURAL JOIN` and `USING (col)` join on same-named columns. `NATURAL` is risky because adding a column can change the join."
          ],
          table: {
            title: "Which rows survive",
            head: ["Join", "Matched rows", "Unmatched left", "Unmatched right"],
            rows: [
              ["INNER", "Yes", "No", "No"],
              ["LEFT", "Yes", "Yes (right cols NULL)", "No"],
              ["RIGHT", "Yes", "No", "Yes (left cols NULL)"],
              ["FULL", "Yes", "Yes", "Yes"],
              ["CROSS", "Every pair, no condition", "—", "—"]
            ]
          },
          code: [
            {
              title: "INNER vs LEFT vs FULL",
              src: `CREATE TABLE dept (id INT, name TEXT);
CREATE TABLE emp  (name TEXT, dept_id INT);
INSERT INTO dept VALUES (1,'IT'),(2,'HR'),(3,'Legal');
INSERT INTO emp  VALUES ('asha',1),('ben',1),('chen',2),('dev',NULL);

SELECT e.name, d.name AS dept FROM emp e INNER JOIN dept d ON d.id = e.dept_id;
SELECT d.name AS dept, e.name FROM dept d LEFT JOIN emp e ON e.dept_id = d.id;
SELECT e.name, d.name AS dept FROM emp e FULL JOIN dept d ON d.id = e.dept_id;`,
              out: `name  dept
----  ----
asha  IT  
ben   IT  
chen  HR  
dept   name
-----  ----
IT     asha
IT     ben 
HR     chen
Legal      
name  dept 
----  -----
asha  IT   
ben   IT   
chen  HR   
dev        
      Legal`
            },
            {
              title: "ON vs WHERE in a LEFT JOIN, CROSS and SELF join",
              src: `CREATE TABLE dept (id INT, name TEXT);
CREATE TABLE emp  (id INT, name TEXT, dept_id INT, manager_id INT, active INT);
INSERT INTO dept VALUES (1,'IT'),(2,'HR');
INSERT INTO emp VALUES (1,'asha',1,NULL,1),(2,'ben',1,1,0),(3,'chen',2,1,0);

-- filter in ON: keeps every dept, only active people attached
SELECT d.name, e.name AS active_emp
FROM dept d LEFT JOIN emp e ON e.dept_id = d.id AND e.active = 1;

-- filter in WHERE: turns the LEFT JOIN into an inner join
SELECT d.name, e.name AS active_emp
FROM dept d LEFT JOIN emp e ON e.dept_id = d.id WHERE e.active = 1;

SELECT s.size, c.colour FROM (SELECT 'S' AS size UNION ALL SELECT 'M') s
CROSS JOIN (SELECT 'red' AS colour UNION ALL SELECT 'blue') c;

SELECT e.name AS employee, m.name AS manager
FROM emp e LEFT JOIN emp m ON m.id = e.manager_id;`,
              out: `name  active_emp
----  ----------
IT    asha      
HR              
name  active_emp
----  ----------
IT    asha      
size  colour
----  ------
S     red   
S     blue  
M     red   
M     blue  
employee  manager
--------  -------
asha             
ben       asha   
chen      asha`
            }
          ],
          tips: [
            "`LEFT JOIN b ... WHERE b.x = 1` is the most common join bug. Move the condition into `ON`, or write `INNER JOIN` if that is what you mean.",
            "`SELECT ... FROM a, b` without a `WHERE` is an accidental cross join.",
            "When you aggregate across two one-to-many joins, pre-aggregate each child table in a subquery first to avoid fan-out."
          ],
          qa: [
            ["Difference between INNER JOIN and LEFT JOIN?", "**INNER JOIN** returns only rows that have a match in both tables. **LEFT JOIN** returns every row from the left table plus matching right rows; when there is no match the right columns are NULL.\nSo `LEFT JOIN` row count is always ≥ the left table's row count (if keys are unique on the right)."],
            ["What happens if you put a condition on the right table in WHERE after a LEFT JOIN?", "Unmatched left rows have NULL in right columns, so `WHERE right.col = x` evaluates to UNKNOWN and drops them. The **LEFT JOIN silently becomes an INNER JOIN**. Put the condition in the `ON` clause to filter what gets attached without losing left rows."],
            ["How do you do a FULL OUTER JOIN in MySQL?", "MySQL has no `FULL JOIN`. Use `SELECT ... FROM a LEFT JOIN b ON ... UNION SELECT ... FROM a RIGHT JOIN b ON ...`. `UNION` removes the duplicated matched rows; or use `UNION ALL` with the second half limited to `WHERE a.id IS NULL`."],
            ["What is a self join? Give a use case.", "A **self join** joins a table to itself using two aliases. Classic case: `employees(id, manager_id)` → join `e` to `m ON m.id = e.manager_id` to list each employee with their manager, or to find employees who earn more than their manager."],
          ],
          hood: {
            impl: "The optimizer picks a physical join algorithm per join based on sizes, indexes and sort order.",
            diagram: `  Nested loop            Hash join              Merge join
  ───────────            ─────────              ──────────
  for a in A:            build:                 A sorted ──┐
    for b in B(idx):       B ──▶ ┌──────────┐              ├─▶ walk both
      if a~b: emit               │ key → row│   B sorted ──┘   in step
                         probe:  └──────────┘
                           A ──▶ lookup each

  best: small outer,     best: large inputs,    best: inputs already
  index on inner         equality, fits RAM     sorted (index)`,
            points: [
              "**Nested loop** is O(n × m) without an index, but with an index on the inner key it is the best plan for small driving sets.",
              "**Hash join** works only for equality (`=`) conditions and needs memory for the build side; it spills to disk when it does not fit.",
              "**Merge join** needs both inputs sorted on the key and handles range conditions poorly. MySQL uses nested loop and hash join (8.0.18+); SQLite uses nested loops with automatic indexes."
            ]
          }
        },
        {
          id: "semi-anti", t: "Semi-joins, anti-joins & the NOT IN NULL trap", level: "mid",
          tldr: "EXISTS/IN keep rows that have a match; NOT EXISTS keeps rows that don't, and NOT IN breaks when NULLs appear.",
          points: [
            "A **semi-join** returns left rows that have at least one match, **without duplicating** them. Write it with `EXISTS` or `IN`.",
            "An **anti-join** returns left rows with **no** match. Write it with `NOT EXISTS` or `LEFT JOIN ... WHERE right.key IS NULL`.",
            "`x NOT IN (subquery)` is `x <> v1 AND x <> v2 AND ...`. If any `v` is NULL, every comparison chain becomes UNKNOWN, so **no rows** come back.",
            "`NOT EXISTS` only asks 'is there a row?' so NULLs do not affect it. It is the safe default for anti-joins.",
            "`EXISTS` can stop at the first match. Modern planners (PostgreSQL, MySQL 8) turn both `IN` and `EXISTS` into the same semi-join plan, so pick for clarity, not speed.",
            "A plain `INNER JOIN` used as a filter duplicates left rows when the right side has many matches; `EXISTS` does not."
          ],
          table: {
            head: ["Pattern", "Semantics", "NULL-safe", "Duplicates left rows?"],
            rows: [
              ["`WHERE EXISTS (...)`", "Semi-join", "Yes", "No"],
              ["`WHERE x IN (...)`", "Semi-join", "Yes (NULLs just never match)", "No"],
              ["`INNER JOIN`", "Join", "Yes", "Yes, on fan-out"],
              ["`WHERE NOT EXISTS (...)`", "Anti-join", "Yes", "No"],
              ["`LEFT JOIN ... IS NULL`", "Anti-join", "Yes (test a NOT NULL key)", "No"],
              ["`WHERE x NOT IN (...)`", "Anti-join*", "**No**: one NULL ⇒ zero rows", "No"]
            ]
          },
          code: {
            title: "Customers with no orders: three ways, one trap",
            src: `CREATE TABLE customer (id INT, name TEXT);
CREATE TABLE orders   (id INT, customer_id INT);
INSERT INTO customer VALUES (1,'asha'),(2,'ben'),(3,'chen');
INSERT INTO orders   VALUES (10,1),(11,1),(12,NULL);   -- one guest order

SELECT 'semi' AS kind, name FROM customer c
WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);

SELECT 'not exists' AS kind, name FROM customer c
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);

SELECT 'left join' AS kind, c.name FROM customer c
LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL;

SELECT 'not in' AS kind, COUNT(*) AS rows_found FROM customer
WHERE id NOT IN (SELECT customer_id FROM orders);       -- NULL in list!`,
            out: `kind  name
----  ----
semi  asha
kind        name
----------  ----
not exists  ben 
not exists  chen
kind       name
---------  ----
left join  ben 
left join  chen
kind    rows_found
------  ----------
not in  0`
          },
          tips: [
            "If you must use `NOT IN`, add `WHERE col IS NOT NULL` inside the subquery.",
            "In the `LEFT JOIN ... IS NULL` pattern, test a column that is never NULL in real matches (the primary key), not a nullable column."
          ],
          qa: [
            ["Why can `NOT IN` return zero rows?", "`x NOT IN (1, 2, NULL)` means `x <> 1 AND x <> 2 AND x <> NULL`. The last part is UNKNOWN, so the whole expression is at best UNKNOWN and **never TRUE**. One NULL in the subquery result empties the output. Use **NOT EXISTS** instead."],
            ["EXISTS vs IN: which is faster?", "Historically `EXISTS` was faster for large subqueries because it stops at the first match, and `IN` was fine for small lists. Today PostgreSQL, MySQL 8 and SQL Server rewrite both into the same **semi-join**, so performance is usually equal. The real difference is **NOT IN vs NOT EXISTS** with NULLs."],
            ["What is a semi-join and an anti-join?", "A **semi-join** returns rows from the left table that have at least one match on the right, each left row once. An **anti-join** returns left rows that have no match. SQL has no keyword for them; you write `EXISTS`/`IN` and `NOT EXISTS`/`LEFT JOIN ... IS NULL`."],
          ],
          hood: {
            impl: "NOT IN expands to a chain of <> comparisons joined by AND, and three-valued logic makes one NULL poison the chain.",
            diagram: `  id = 2   NOT IN (1, 1, NULL)
        ┌──────────────┬──────────────┬────────────────┐
        │  2 <> 1      │  2 <> 1      │  2 <> NULL     │
        │  TRUE        │  TRUE        │  UNKNOWN       │
        └──────┬───────┴──────┬───────┴───────┬────────┘
               └──── AND ─────┴───── AND ─────┘
                               │
                           UNKNOWN  ──▶ WHERE drops the row

  NOT EXISTS: "any row with customer_id = 2?" ──▶ no ──▶ TRUE ✔`,
            points: [
              "PostgreSQL can plan `NOT EXISTS` as a **hash anti-join**; `NOT IN` on a nullable column often cannot be turned into one, so it is also slower.",
              "If both columns are declared `NOT NULL`, the planner knows the trap cannot happen and can treat `NOT IN` as an anti-join."
            ]
          }
        },
        {
          id: "set-ops", t: "UNION, UNION ALL, INTERSECT, EXCEPT", level: "mid",
          tldr: "Set operators stack query results vertically; joins combine them horizontally.",
          points: [
            "Both queries need the **same number of columns** with compatible types. Column names come from the first query.",
            "`UNION` removes duplicates (needs a sort or hash). `UNION ALL` keeps everything and is cheaper. Default to `UNION ALL` when duplicates are impossible or wanted.",
            "`INTERSECT` returns rows in both results; `EXCEPT` returns rows in the first but not the second (`MINUS` in Oracle). MySQL added both in 8.0.31.",
            "Set operators compare rows with NULLs treated as equal (unlike `=`), so they are null-safe for 'what changed between two tables'.",
            "One `ORDER BY`/`LIMIT` at the end applies to the combined result. To sort or limit a part, wrap it in a subquery.",
            "Precedence: `INTERSECT` binds tighter than `UNION`/`EXCEPT` in the SQL standard and PostgreSQL. SQLite evaluates them left to right, so use parentheses or subqueries for portable code."
          ],
          table: {
            head: ["Operator", "Returns", "Duplicates"],
            rows: [
              ["`UNION`", "Rows in A or B", "Removed"],
              ["`UNION ALL`", "All rows of A then B", "Kept"],
              ["`INTERSECT`", "Rows in both A and B", "Removed (`INTERSECT ALL` in PostgreSQL keeps)"],
              ["`EXCEPT`", "Rows in A not in B", "Removed (`EXCEPT ALL` in PostgreSQL keeps)"]
            ]
          },
          code: {
            src: `CREATE TABLE jan (customer TEXT);
CREATE TABLE feb (customer TEXT);
INSERT INTO jan VALUES ('asha'),('ben'),('ben'),(NULL);
INSERT INTO feb VALUES ('ben'),('chen'),(NULL);

SELECT 'union' AS op, COUNT(*) AS n FROM (SELECT customer FROM jan UNION SELECT customer FROM feb)
UNION ALL
SELECT 'union all', COUNT(*) FROM (SELECT customer FROM jan UNION ALL SELECT customer FROM feb);

SELECT customer AS in_both FROM jan INTERSECT SELECT customer FROM feb;
SELECT customer AS churned FROM jan EXCEPT SELECT customer FROM feb;`,
            out: `op         n
---------  -
union      4
union all  7
in_both
-------
       
ben    
churned
-------
asha`
          },
          tips: [
            "`UNION` used just to concatenate two disjoint sets wastes a sort. Use `UNION ALL`.",
            "Columns are matched by **position**, not name. Swapping two columns in one branch silently mixes data."
          ],
          qa: [
            ["Difference between UNION and UNION ALL?", "**UNION** combines results and removes duplicate rows, which needs a sort or hash step. **UNION ALL** just appends results and keeps duplicates, so it is faster. Use `UNION ALL` unless you actually need deduplication."],
            ["Difference between a JOIN and a UNION?", "A **JOIN** combines columns from related rows side by side (wider result). A **UNION** stacks rows from queries with the same shape (longer result)."],
            ["How do you find rows that are in table A but not in table B?", "`SELECT ... FROM a EXCEPT SELECT ... FROM b` compares whole rows and treats NULLs as equal. To compare by key only, use `NOT EXISTS`. In MySQL before 8.0.31 there is no `EXCEPT`, so use `NOT EXISTS` or `LEFT JOIN ... IS NULL`."]
          ]
        }
      ]
    },
    {
      g: "Aggregation, subqueries & CTEs",
      items: [
        {
          id: "group-by-case", t: "GROUP BY, aggregates & CASE", level: "mid",
          tldr: "GROUP BY collapses rows into one per key; CASE inside aggregates gives conditional counts and pivots.",
          points: [
            "Every selected column must be either in `GROUP BY` or inside an aggregate. PostgreSQL allows other columns of a table if you group by its **primary key** (functional dependency).",
            "MySQL with `ONLY_FULL_GROUP_BY` (default since 5.7) enforces the rule. SQLite allows 'bare' columns and picks a value from some row in the group; with a lone `MAX()`/`MIN()` it takes the row holding the max/min.",
            "Core aggregates: `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`. String aggregation: `STRING_AGG` (PostgreSQL, SQL Server, SQLite 3.44+), `GROUP_CONCAT` (MySQL, SQLite).",
            "`CASE WHEN cond THEN x ... ELSE y END` is the SQL if/else. Without `ELSE`, the result is NULL. It works in `SELECT`, `WHERE`, `ORDER BY`, `GROUP BY` and inside aggregates.",
            "**Conditional aggregation**: `SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END)`. PostgreSQL and SQLite also support `COUNT(*) FILTER (WHERE status = 'paid')`.",
            "`ROLLUP`, `CUBE` and `GROUPING SETS` produce subtotals (PostgreSQL, SQL Server; MySQL has `WITH ROLLUP`; SQLite has none)."
          ],
          code: [
            {
              title: "Group, aggregate and bucket with CASE",
              src: `CREATE TABLE sale (region TEXT, product TEXT, amount INT, status TEXT);
INSERT INTO sale VALUES ('N','pen',10,'paid'),('N','book',50,'paid'),('N','pen',15,'refund'),
                        ('S','pen',20,'paid'),('S','book',70,'paid'),('S','book',30,'paid');

SELECT region,
       COUNT(*)                                            AS orders,
       SUM(amount)                                         AS gross,
       SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END) AS net,
       COUNT(*) FILTER (WHERE status = 'refund')           AS refunds,
       GROUP_CONCAT(DISTINCT product)                      AS products
FROM sale GROUP BY region ORDER BY region;

SELECT CASE WHEN amount >= 50 THEN 'big'
            WHEN amount >= 20 THEN 'medium'
            ELSE 'small' END AS bucket,
       COUNT(*) AS n
FROM sale GROUP BY bucket ORDER BY MIN(amount);`,
              out: `region  orders  gross  net  refunds  products
------  ------  -----  ---  -------  --------
N       3       75     60   1        pen,book
S       3       120    120  0        pen,book
bucket  n
------  -
small   2
medium  2
big     2`
            },
            {
              title: "Pivot rows into columns",
              src: `CREATE TABLE score (student TEXT, subject TEXT, marks INT);
INSERT INTO score VALUES ('asha','math',90),('asha','sci',80),
                         ('ben','math',70),('ben','sci',85),('ben','eng',60);

SELECT student,
       MAX(CASE WHEN subject = 'math' THEN marks END) AS math,
       MAX(CASE WHEN subject = 'sci'  THEN marks END) AS sci,
       MAX(CASE WHEN subject = 'eng'  THEN marks END) AS eng
FROM score GROUP BY student;`,
              out: `student  math  sci  eng
-------  ----  ---  ---
asha     90    80      
ben      70    85   60`
            }
          ],
          tips: [
            "`AVG` of an integer column: PostgreSQL returns numeric, SQLite returns a float. But `SUM(a) / COUNT(*)` with integers is **integer division** in PostgreSQL and SQLite (MySQL `/` returns a decimal). Multiply by `1.0` first.",
            "`CASE` evaluates branches top to bottom and stops at the first TRUE; order matters for overlapping ranges.",
            "SQL Server and Oracle have a `PIVOT` operator; PostgreSQL has `crosstab()` in the `tablefunc` extension. Conditional aggregation works everywhere."
          ],
          qa: [
            ["Why do I get 'column must appear in the GROUP BY clause or be used in an aggregate'?", "After grouping there is one output row per group. A non-grouped column could have **many values** in that group, so the engine does not know which to show. Add it to `GROUP BY`, wrap it in an aggregate (`MAX`, `ANY_VALUE` in MySQL), or group by the table's primary key in PostgreSQL."],
            ["How do you count rows matching different conditions in one query?", "Use **conditional aggregation**: `SUM(CASE WHEN cond THEN 1 ELSE 0 END)` or `COUNT(CASE WHEN cond THEN 1 END)` (COUNT skips the NULLs from the missing `ELSE`). PostgreSQL and SQLite also support `COUNT(*) FILTER (WHERE cond)`."],
            ["How do you pivot rows to columns without a PIVOT keyword?", "`GROUP BY` the row key and add one `MAX(CASE WHEN category = 'x' THEN value END) AS x` per output column. Each `CASE` keeps only one category's value; `MAX` collapses the group to one non-NULL value."],
          ]
        },
        {
          id: "subqueries", t: "Subqueries: scalar, correlated, derived tables", level: "mid",
          tldr: "A subquery is a query inside another; a correlated one depends on the current outer row.",
          points: [
            "**Scalar subquery**: returns one value, usable anywhere an expression is (`SELECT`, `WHERE`). Returns NULL if it finds no row; errors if it finds more than one (SQLite silently takes the first).",
            "**Table subquery / derived table**: in `FROM (...) AS t`. Must have an alias in PostgreSQL (before 16) and MySQL.",
            "**Non-correlated**: does not reference the outer query; logically evaluated once.",
            "**Correlated**: references outer columns (`WHERE e2.dept = e.dept`), so logically it runs once per outer row. Optimizers often rewrite it into a join.",
            "Comparison operators with sets: `IN`, `EXISTS`, `= ANY`, `> ALL`. `> ALL (empty set)` is TRUE (`ANY`/`ALL` are not supported in SQLite).",
            "PostgreSQL and MySQL 8 support `LATERAL` (SQL Server: `CROSS APPLY`) for a derived table that can reference earlier `FROM` items, e.g. 'top 3 orders per customer'."
          ],
          table: {
            head: ["", "Non-correlated", "Correlated"],
            rows: [
              ["References outer query", "No", "Yes"],
              ["Logical evaluation", "Once", "Once per outer row"],
              ["Can run on its own", "Yes", "No"],
              ["Typical use", "`IN (SELECT ...)`, compare to global AVG", "Compare to the row's group, `EXISTS`"],
              ["Typical rewrite", "Join or hash lookup", "Join + GROUP BY, or window function"]
            ]
          },
          code: {
            src: `CREATE TABLE emp (name TEXT, dept TEXT, salary INT);
INSERT INTO emp VALUES ('asha','IT',90),('ben','IT',70),('chen','HR',50),
                       ('dev','HR',65),('eva','Ops',60);

-- non-correlated: above the company average (computed once)
SELECT name, salary FROM emp
WHERE salary > (SELECT AVG(salary) FROM emp);

-- correlated: above their own department's average
SELECT e.name, e.dept, e.salary FROM emp e
WHERE e.salary > (SELECT AVG(salary) FROM emp x WHERE x.dept = e.dept);

-- derived table + scalar subquery in SELECT
SELECT d.dept, d.avg_sal, (SELECT MAX(salary) FROM emp) AS company_max
FROM (SELECT dept, AVG(salary) AS avg_sal FROM emp GROUP BY dept) AS d
ORDER BY d.avg_sal DESC;`,
            out: `name  salary
----  ------
asha  90    
ben   70    
name  dept  salary
----  ----  ------
asha  IT    90    
dev   HR    65    
dept  avg_sal  company_max
----  -------  -----------
IT    80.0     90         
Ops   60.0     90         
HR    57.5     90`
          },
          tips: [
            "A correlated scalar subquery in `SELECT` over a big table can be N+1 queries in disguise. A join with `GROUP BY` or a window function (`AVG(salary) OVER (PARTITION BY dept)`) is usually better.",
            "`WHERE x = (SELECT ...)` fails at runtime in PostgreSQL if the subquery returns two rows. Use `IN` or make the subquery unique."
          ],
          qa: [
            ["Difference between a correlated and a non-correlated subquery?", "A **non-correlated** subquery is independent: it can run alone and is evaluated once. A **correlated** subquery refers to columns of the outer query, so logically it is re-evaluated for every outer row. Example: 'employees earning above their department average' needs correlation on `dept`."],
            ["Subquery vs JOIN: which should you use?", "Use a **join** when you need columns from both tables. Use **EXISTS/IN** when you only filter, because it cannot duplicate rows. Performance is usually similar since optimizers rewrite subqueries to joins, but correlated subqueries in `SELECT` can be slow on engines that don't decorrelate them."],
            ["What is a LATERAL join?", "A **LATERAL** subquery in `FROM` can reference columns from tables listed before it, like a correlated subquery that returns many rows and columns. Use case: for each customer, join their 3 latest orders (`LEFT JOIN LATERAL (SELECT ... WHERE o.cust = c.id ORDER BY ts DESC LIMIT 3) ON true`). SQL Server calls it `CROSS APPLY`/`OUTER APPLY`."]
          ]
        },
        {
          id: "ctes", t: "CTEs & recursive CTEs", level: "adv",
          tldr: "WITH names a subquery for readability; WITH RECURSIVE repeatedly feeds its own output back to walk trees and build series.",
          points: [
            "A **CTE** (`WITH name AS (...)`) is a named, statement-scoped subquery. Later CTEs and the main query can reference it, even several times.",
            "Benefits: readability, step-by-step logic, and reuse within one statement. It is not stored anywhere after the statement ends.",
            "Materialization: PostgreSQL 12+ inlines a non-recursive CTE that is referenced once (so filters push in); force behaviour with `AS MATERIALIZED` / `NOT MATERIALIZED`. Before 12 every CTE was an optimization fence. SQLite also accepts these hints.",
            "**Recursive CTE** = anchor member `UNION ALL` recursive member that references the CTE. It runs until the recursive part returns no rows.",
            "Syntax: PostgreSQL and MySQL 8 need `WITH RECURSIVE`; SQL Server omits `RECURSIVE`; SQLite accepts both.",
            "Always include a stop condition (`WHERE depth < 10`) or cycle protection; PostgreSQL 14+ also has a `CYCLE` clause. `UNION` (not `ALL`) in a recursive CTE drops repeated rows, which can stop simple cycles."
          ],
          code: [
            {
              title: "Org chart: depth and path from a self-referencing table",
              src: `CREATE TABLE emp (id INT, name TEXT, manager_id INT);
INSERT INTO emp VALUES (1,'ceo',NULL),(2,'cto',1),(3,'cfo',1),
                       (4,'dev1',2),(5,'dev2',2),(6,'intern',4);

WITH RECURSIVE chain(id, name, depth, path) AS (
  SELECT id, name, 0, name FROM emp WHERE manager_id IS NULL        -- anchor
  UNION ALL
  SELECT e.id, e.name, c.depth + 1, c.path || ' > ' || e.name       -- recursive
  FROM emp e JOIN chain c ON e.manager_id = c.id
)
SELECT depth, path FROM chain ORDER BY path;`,
              out: `depth  path                     
-----  -------------------------
0      ceo                      
1      ceo > cfo                
1      ceo > cto                
2      ceo > cto > dev1         
3      ceo > cto > dev1 > intern
2      ceo > cto > dev2`
            },
            {
              title: "All reports under 'cto' and a date series",
              src: `CREATE TABLE emp (id INT, name TEXT, manager_id INT);
INSERT INTO emp VALUES (1,'ceo',NULL),(2,'cto',1),(3,'cfo',1),
                       (4,'dev1',2),(5,'dev2',2),(6,'intern',4);

WITH RECURSIVE sub(id) AS (
  SELECT id FROM emp WHERE name = 'cto'
  UNION ALL
  SELECT e.id FROM emp e JOIN sub s ON e.manager_id = s.id
)
SELECT COUNT(*) - 1 AS reports_under_cto FROM sub;

WITH RECURSIVE d(day) AS (
  SELECT date('2026-01-30')
  UNION ALL
  SELECT date(day, '+1 day') FROM d WHERE day < '2026-02-02'
)
SELECT day FROM d;`,
              out: `reports_under_cto
-----------------
3                
day       
----------
2026-01-30
2026-01-31
2026-02-01
2026-02-02`
            }
          ],
          tips: [
            "A missing join condition or a cycle in the data (A manages B manages A) makes a recursive CTE run forever. Add a depth limit while developing.",
            "PostgreSQL has `generate_series()` for number/date series; MySQL and SQLite need a recursive CTE (SQLite's CLI also offers a `generate_series` extension).",
            "A CTE does not cache results across statements. If many queries need the same result, use a view, a temp table or a materialized view."
          ],
          qa: [
            ["What is a CTE and why use it over a subquery?", "A **CTE** is a named subquery defined with `WITH` and visible only in that statement. It makes long queries readable top-to-bottom, lets you reference the same intermediate result more than once, and is the only way to write **recursion** in standard SQL. Performance is usually the same as an equivalent subquery in modern engines."],
            ["How does a recursive CTE execute?", "It runs the **anchor** query once to get the first working set. Then it repeatedly runs the **recursive** member using only the rows produced in the previous step, appending results, until a step returns no rows. Finally the main query reads the accumulated result."],
            ["How do you find all subordinates of a manager, at any depth?", "A recursive CTE: anchor = the manager row; recursive part = `JOIN emp e ON e.manager_id = cte.id`. Carry a `depth` column and maybe a `path` string. Guard against cycles with a depth limit or by checking the path."],
            ["CTE vs temp table vs view?", "A **CTE** lives for one statement. A **temp table** lives for the session, holds real data and can be indexed, good for reusing a heavy intermediate result across statements. A **view** is a permanent named query in the schema, re-run on each use."],
          ],
          hood: {
            impl: "The engine keeps a result table and a working table; each iteration runs the recursive member against the working table only.",
            diagram: `  ┌──────────────┐
  │ anchor query │──▶ working = {ceo}       result = {ceo}
  └──────────────┘
          │
          ▼  iteration 1: emp JOIN working
     working = {cto, cfo}                   result += {cto, cfo}
          │
          ▼  iteration 2
     working = {dev1, dev2}                 result += {dev1, dev2}
          │
          ▼  iteration 3
     working = {intern}                     result += {intern}
          │
          ▼  iteration 4
     working = {}  ──▶ stop, main query reads result`,
            points: [
              "This is breadth-first by default in PostgreSQL; PostgreSQL 14+ adds `SEARCH DEPTH FIRST BY ...` / `SEARCH BREADTH FIRST BY ...` to control and expose the order.",
              "With `UNION` instead of `UNION ALL`, rows already in the result are discarded, which is a cheap way to stop on cycles in graph walks.",
              "SQLite processes the queue in FIFO order by default; an `ORDER BY` inside the recursive CTE turns it into a priority queue (e.g. depth-first)."
            ]
          }
        }
      ]
    },
    {
      g: "Window functions",
      items: [
        {
          id: "window-ranking", t: "Window functions: ROW_NUMBER, RANK, DENSE_RANK, NTILE", level: "mid",
          tldr: "A window function computes a value across related rows while keeping every row in the output.",
          points: [
            "Syntax: `fn(...) OVER (PARTITION BY a ORDER BY b frame)`. `PARTITION BY` splits rows into groups; `ORDER BY` orders rows inside each group.",
            "Unlike `GROUP BY`, rows are **not collapsed**: you get the detail row and the group value side by side.",
            "`ROW_NUMBER()` gives unique 1,2,3… (ties broken arbitrarily). `RANK()` gives ties the same rank and **leaves gaps** (1,2,2,4). `DENSE_RANK()` gives ties the same rank **without gaps** (1,2,2,3).",
            "`NTILE(n)` splits ordered rows into n nearly equal buckets (quartiles, deciles). `PERCENT_RANK()` and `CUME_DIST()` give relative positions.",
            "Any aggregate can be a window: `SUM(x) OVER (PARTITION BY dept)` gives the department total on every row.",
            "Support: PostgreSQL (since 8.4), MySQL 8.0+, SQLite 3.25+, SQL Server. MySQL 5.7 has none.",
            "A named window avoids repetition: `... OVER w ... WINDOW w AS (PARTITION BY dept ORDER BY salary DESC)`."
          ],
          table: {
            title: "Salaries 100, 90, 90, 80",
            head: ["Function", "Result", "Use for"],
            rows: [
              ["`ROW_NUMBER()`", "1, 2, 3, 4", "Dedup, pick exactly one row per group, pagination"],
              ["`RANK()`", "1, 2, 2, 4", "Competition ranking (Olympic style)"],
              ["`DENSE_RANK()`", "1, 2, 2, 3", "Nth highest distinct value"],
              ["`NTILE(2)`", "1, 1, 2, 2", "Buckets: quartiles, percentiles"],
              ["`COUNT(*) OVER ()`", "4, 4, 4, 4", "Total count on every row"]
            ]
          },
          code: {
            src: `CREATE TABLE emp (name TEXT, dept TEXT, salary INT);
INSERT INTO emp VALUES ('asha','IT',100),('ben','IT',90),('chen','IT',90),
                       ('dev','IT',80),('eva','HR',70),('farid','HR',60);

SELECT name, dept, salary,
       ROW_NUMBER() OVER w AS rn,
       RANK()       OVER w AS rnk,
       DENSE_RANK() OVER w AS drnk,
       NTILE(2)     OVER w AS half,
       SUM(salary)  OVER (PARTITION BY dept) AS dept_total,
       ROUND(100.0 * salary / SUM(salary) OVER (PARTITION BY dept), 1) AS pct
FROM emp
WINDOW w AS (PARTITION BY dept ORDER BY salary DESC)
ORDER BY dept DESC, salary DESC, name;`,
            out: `name   dept  salary  rn  rnk  drnk  half  dept_total  pct 
-----  ----  ------  --  ---  ----  ----  ----------  ----
asha   IT    100     1   1    1     1     360         27.8
ben    IT    90      2   2    2     1     360         25.0
chen   IT    90      3   2    2     2     360         25.0
dev    IT    80      4   4    3     2     360         22.2
eva    HR    70      1   1    1     1     130         53.8
farid  HR    60      2   2    2     2     130         46.2`
          },
          tips: [
            "`ROW_NUMBER()` with ties is non-deterministic. Add a tie-breaker (`ORDER BY salary DESC, id`) if the chosen row matters.",
            "You cannot use a window function in `WHERE`, `GROUP BY` or `HAVING`. Wrap the query and filter outside.",
            "You can nest an aggregate inside a window: `SUM(SUM(amount)) OVER ()` gives the grand total next to grouped rows."
          ],
          qa: [
            ["Difference between ROW_NUMBER, RANK and DENSE_RANK?", "All three number rows in `ORDER BY` order within a partition. **ROW_NUMBER** always gives unique numbers (1,2,3,4). **RANK** gives ties the same number and skips the next ones (1,2,2,4). **DENSE_RANK** gives ties the same number with no gaps (1,2,2,3)."],
            ["Difference between GROUP BY and a window function?", "**GROUP BY** collapses each group into one output row, so detail columns are lost. A **window function** computes the group value but keeps every input row, so you can show `salary` next to `AVG(salary) OVER (PARTITION BY dept)` in one pass."],
            ["Why can't I use ROW_NUMBER() in WHERE?", "Window functions are evaluated in the `SELECT` step, which comes **after** `WHERE`, `GROUP BY` and `HAVING`. Compute it in a CTE or subquery and filter in the outer query."],
          ],
          hood: {
            impl: "The engine sorts rows by (partition keys, order keys), then streams each partition once, maintaining per-function state.",
            diagram: `  input rows ──▶ sort by (dept, salary DESC) ──▶ stream partitions
                                                        │
  ┌───────────── partition dept = IT ───────────────────┴──┐
  │ asha 100 │ ben 90  │ chen 90 │ dev 80  │ ◀─ one pass   │
  │ rn 1     │ rn 2    │ rn 3    │ rn 4    │    row by row │
  │ rank 1   │ rank 2  │ rank 2  │ rank 4  │               │
  └────────────────────────────────────────────────────────┘
  ┌───────── partition dept = HR ─────────┐
  │ eva 70   │ farid 60 │                 │ ◀─ counters reset
  └───────────────────────────────────────┘`,
            points: [
              "Window functions with the same `PARTITION BY`/`ORDER BY` share one sort; different windows may need extra sorts, so reuse a named `WINDOW` when you can.",
              "An index on `(dept, salary DESC)` can supply rows pre-sorted and remove the sort step.",
              "Running aggregates are computed incrementally (add the new row, subtract the row leaving the frame) where the function allows it."
            ]
          }
        },
        {
          id: "window-frames", t: "LAG/LEAD, running totals & window frames", level: "adv",
          tldr: "Offset functions look at neighbouring rows; the frame clause decides which rows an aggregate window sees.",
          points: [
            "`LAG(col, n, default)` reads n rows back, `LEAD` reads n rows ahead within the partition. Use them for day-over-day change, previous status, session gaps.",
            "`FIRST_VALUE`, `LAST_VALUE`, `NTH_VALUE` read a specific row of the **frame**.",
            "Frame syntax: `{ROWS | RANGE | GROUPS} BETWEEN start AND end`, with bounds `UNBOUNDED PRECEDING`, `n PRECEDING`, `CURRENT ROW`, `n FOLLOWING`, `UNBOUNDED FOLLOWING`.",
            "`ROWS` counts physical rows. `RANGE` uses the `ORDER BY` value, so **peer rows (ties) are included together**. `GROUPS` counts peer groups (PostgreSQL 11+, SQLite).",
            "Default frame with `ORDER BY`: `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`. Without `ORDER BY`: the whole partition.",
            "Because of that default, `LAST_VALUE(x) OVER (ORDER BY y)` returns the **current row's** value (end of frame = current row). Add `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`.",
            "Moving average over the last 3 rows: `AVG(x) OVER (ORDER BY d ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)`. `RANGE` with an interval (`RANGE BETWEEN INTERVAL '6 days' PRECEDING ...`) works in PostgreSQL and MySQL."
          ],
          table: {
            head: ["Frame", "Rows included for current row", "Ties"],
            rows: [
              ["(default with ORDER BY)", "Start → current row **and its peers**", "Share the same value"],
              ["`ROWS UNBOUNDED PRECEDING`", "Start → current physical row", "Get different values"],
              ["`ROWS BETWEEN 2 PRECEDING AND CURRENT ROW`", "Last 3 rows", "—"],
              ["`RANGE BETWEEN 10 PRECEDING AND CURRENT ROW`", "Rows whose order value is within 10", "Included together"],
              ["`ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`", "Whole partition", "—"]
            ]
          },
          code: [
            {
              title: "LAG/LEAD, running total and moving average",
              src: `CREATE TABLE daily (day TEXT, revenue INT);
INSERT INTO daily VALUES ('2026-03-01',100),('2026-03-02',140),('2026-03-03',90),
                         ('2026-03-04',200),('2026-03-05',160);

SELECT day, revenue,
       LAG(revenue)  OVER (ORDER BY day)            AS prev,
       revenue - LAG(revenue, 1, revenue) OVER (ORDER BY day) AS change,
       LEAD(revenue) OVER (ORDER BY day)            AS next,
       SUM(revenue)  OVER (ORDER BY day)            AS running_total,
       ROUND(AVG(revenue) OVER (ORDER BY day
             ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 1) AS avg_3d
FROM daily;`,
              out: `day         revenue  prev  change  next  running_total  avg_3d
----------  -------  ----  ------  ----  -------------  ------
2026-03-01  100            0       140   100            100.0 
2026-03-02  140      100   40      90    240            120.0 
2026-03-03  90       140   -50     200   330            110.0 
2026-03-04  200      90    110     160   530            143.3 
2026-03-05  160      200   -40           690            150.0`
            },
            {
              title: "RANGE (default) vs ROWS with ties, and the LAST_VALUE trap",
              src: `CREATE TABLE t (k INT, v INT);
INSERT INTO t VALUES (1,10),(2,20),(2,30),(3,40);

SELECT k, v,
       SUM(v) OVER (ORDER BY k)                          AS range_sum,
       SUM(v) OVER (ORDER BY k ROWS UNBOUNDED PRECEDING) AS rows_sum,
       LAST_VALUE(v) OVER (ORDER BY k, v)                AS last_default,
       LAST_VALUE(v) OVER (ORDER BY k, v ROWS BETWEEN UNBOUNDED PRECEDING
                                         AND UNBOUNDED FOLLOWING) AS last_all
FROM t ORDER BY k, v;`,
              out: `k  v   range_sum  rows_sum  last_default  last_all
-  --  ---------  --------  ------------  --------
1  10  10         10        10            40      
2  20  60         30        20            40      
2  30  60         60        30            40      
3  40  100        100       40            40`
            }
          ],
          tips: [
            "For a running balance per account, add `PARTITION BY account_id` and a unique tie-breaker in `ORDER BY` with `ROWS`, or equal timestamps will share one total.",
            "`LAG` returns NULL on the first row of each partition. Supply the third argument as a default or wrap with `COALESCE`.",
            "`RANGE` with an offset (`RANGE 7 PRECEDING`) needs exactly one `ORDER BY` column. PostgreSQL 11+ and MySQL 8 accept numbers and dates/timestamps (with `INTERVAL`); SQLite accepts numeric offsets only."
          ],
          qa: [
            ["How do you compute a running (cumulative) total?", "`SUM(amount) OVER (PARTITION BY account ORDER BY ts ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`. Use `ROWS` so rows with the same `ts` don't share the total. Without window functions: a correlated subquery or self join `SUM(b.amount) WHERE b.ts <= a.ts`, which is O(n²)."],
            ["Difference between ROWS and RANGE frames?", "**ROWS** counts physical rows relative to the current row. **RANGE** works on the `ORDER BY` value: all rows with the same value (peers) are in the frame together, and offsets like `RANGE 7 PRECEDING` mean 'values within 7'. The default frame uses RANGE, which is why ties surprise people."],
            ["Why does LAST_VALUE return the current row's value?", "With `ORDER BY` and no explicit frame, the frame ends at the **current row** (plus peers). So the 'last' row of the frame is the current row. Specify `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`, or use `FIRST_VALUE` with the opposite sort order."],
            ["How do you compare each row to the previous row?", "`LAG(col) OVER (PARTITION BY key ORDER BY ts)`. E.g. day-over-day growth: `revenue - LAG(revenue) OVER (ORDER BY day)`. Before window functions you needed a self join on 'previous date', which breaks when dates are missing."],
          ]
        }
      ]
    },
    {
      g: "Schema objects & data changes",
      items: [
        {
          id: "delete-truncate-drop", t: "DELETE vs TRUNCATE vs DROP", level: "basic",
          tldr: "DELETE removes chosen rows, TRUNCATE empties a table quickly, DROP removes the table definition and data.",
          points: [
            "`DELETE FROM t WHERE ...` is **DML**: row by row, can filter, logs each row, fires row triggers, can be rolled back.",
            "`TRUNCATE TABLE t` is **DDL**: deallocates data pages, no `WHERE`, minimal logging, much faster on big tables, resets identity/auto-increment in most engines, does not fire `DELETE` triggers.",
            "`DROP TABLE t` removes data **and** structure: indexes, constraints, triggers and grants go too. Dependent views break or block the drop (`CASCADE` in PostgreSQL).",
            "Rollback: PostgreSQL can roll back `TRUNCATE` and `DROP` inside a transaction. MySQL commits implicitly, so they cannot be undone.",
            "`TRUNCATE` is blocked when other tables reference it by foreign key (PostgreSQL: unless `CASCADE`; MySQL InnoDB: always).",
            "SQLite has no `TRUNCATE`: `DELETE FROM t` without `WHERE` uses a fast 'truncate optimization' internally."
          ],
          table: {
            head: ["", "DELETE", "TRUNCATE", "DROP"],
            rows: [
              ["Type", "DML", "DDL", "DDL"],
              ["WHERE clause", "Yes", "No", "No"],
              ["Removes structure", "No", "No", "Yes"],
              ["Speed on big tables", "Slow (per row)", "Fast", "Fast"],
              ["Fires DELETE triggers", "Yes", "No", "No"],
              ["Resets auto-increment", "No", "Yes (most engines)", "Table gone"],
              ["Rollback", "Yes", "PostgreSQL/SQL Server yes; MySQL/Oracle no", "PostgreSQL/SQL Server yes; MySQL/Oracle no"]
            ]
          },
          code: {
            title: "DELETE keeps the auto-increment counter (SQLite)",
            src: `CREATE TABLE log (id INTEGER PRIMARY KEY AUTOINCREMENT, msg TEXT);
INSERT INTO log (msg) VALUES ('a'), ('b'), ('c');

DELETE FROM log WHERE msg = 'b';            -- targeted delete
SELECT id, msg FROM log;

DELETE FROM log;                             -- 'truncate' in SQLite
INSERT INTO log (msg) VALUES ('d');
SELECT id, msg FROM log;                     -- counter continued at 4

DROP TABLE log;
SELECT COUNT(*) AS tables_left FROM sqlite_schema WHERE name = 'log';`,
            out: `id  msg
--  ---
1   a  
3   c  
id  msg
--  ---
4   d  
tables_left
-----------
0`
          },
          tips: [
            "Deleting millions of rows in one `DELETE` creates a huge transaction and long locks. Delete in batches, or copy the keepers to a new table and swap.",
            "Before a big `DELETE`/`UPDATE`, run the same `WHERE` as a `SELECT COUNT(*)` first, and do it inside a transaction."
          ],
          qa: [
            ["Difference between DELETE, TRUNCATE and DROP?", "**DELETE** is DML that removes rows matching a `WHERE`, logs each row, fires triggers and can be rolled back. **TRUNCATE** is DDL that removes all rows at once by deallocating pages: fast, no `WHERE`, no row triggers, resets identity. **DROP** removes the whole table, including its structure, indexes and constraints."],
            ["Can TRUNCATE be rolled back?", "In **PostgreSQL and SQL Server**, yes, if it runs inside an explicit transaction. In **MySQL and Oracle**, no, because it is DDL with an implicit commit."],
            ["Why is TRUNCATE faster than DELETE?", "DELETE visits every row, writes an undo/WAL record per row, updates every index and fires triggers. TRUNCATE just **deallocates the data pages** (or swaps in a new empty file) and logs that single operation."]
          ]
        },
        {
          id: "constraints", t: "Constraints & keys", level: "mid",
          tldr: "Constraints are rules the database enforces on every write, so bad data cannot get in no matter which app writes it.",
          points: [
            "`NOT NULL`: value required. `DEFAULT`: value when none is given.",
            "`PRIMARY KEY`: unique + not null, one per table, identifies the row. Usually backed by a unique index (clustered in InnoDB and SQL Server by default).",
            "`UNIQUE`: no duplicate values, but NULLs are allowed (usually many). A table can have many unique constraints; they are **candidate keys**.",
            "`FOREIGN KEY ... REFERENCES parent(id)`: value must exist in the parent. Actions `ON DELETE/UPDATE CASCADE | SET NULL | SET DEFAULT | RESTRICT | NO ACTION`.",
            "`CHECK (expr)`: row must not make the expression FALSE (UNKNOWN passes). MySQL enforces `CHECK` only from 8.0.16; older versions parsed and ignored it.",
            "SQLite enforces foreign keys only after `PRAGMA foreign_keys = ON` (per connection).",
            "Keys vocabulary: **super key** (any unique column set), **candidate key** (minimal super key), **primary key** (chosen candidate), **alternate key** (other candidates), **composite key** (several columns), **surrogate** vs **natural** key."
          ],
          code: {
            title: "CHECK, UNIQUE, NOT NULL and ON DELETE CASCADE",
            src: `PRAGMA foreign_keys = ON;
CREATE TABLE customer (
  id    INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  age   INT CHECK (age >= 18)
);
CREATE TABLE orders (
  id          INTEGER PRIMARY KEY,
  customer_id INT NOT NULL REFERENCES customer(id) ON DELETE CASCADE,
  total       INT DEFAULT 0
);
-- OR IGNORE skips rows that violate UNIQUE / NOT NULL / CHECK instead of failing
INSERT OR IGNORE INTO customer (id, email, age) VALUES
  (1,'a@x.io',30), (2,'a@x.io',40), (3,NULL,25), (4,'d@x.io',12), (5,'e@x.io',NULL);
SELECT id, email, age FROM customer;

INSERT INTO orders (customer_id) VALUES (1), (1), (5);
DELETE FROM customer WHERE id = 1;          -- cascades to orders
SELECT id, customer_id, total FROM orders;`,
            out: `id  email   age
--  ------  ---
1   a@x.io  30 
5   e@x.io     
id  customer_id  total
--  -----------  -----
3   5            0`
          },
          tips: [
            "Customer 5 passed `CHECK (age >= 18)` with a NULL age because UNKNOWN is not FALSE. Add `NOT NULL` if the value is required.",
            "Index foreign key columns on the child table. PostgreSQL does not create that index automatically, so parent deletes and joins scan the child.",
            "Prefer `RESTRICT`/`NO ACTION` for important data; `CASCADE` can delete far more than intended through chains."
          ],
          qa: [
            ["Difference between PRIMARY KEY and UNIQUE?", "Both reject duplicates. A **PRIMARY KEY** also forbids NULL, there can be only one per table, and it is the row's main identifier (and the clustered index in InnoDB/SQL Server). A **UNIQUE** constraint allows NULLs (multiple in PostgreSQL/MySQL/SQLite) and a table can have many."],
            ["What do ON DELETE CASCADE and SET NULL do?", "They define what happens to child rows when the parent row is deleted. **CASCADE** deletes the children too. **SET NULL** keeps them but sets the foreign key to NULL. **RESTRICT/NO ACTION** (default) rejects the parent delete while children exist."],
            ["Candidate key vs primary key vs super key?", "A **super key** is any set of columns that uniquely identifies a row. A **candidate key** is a minimal super key (remove any column and it stops being unique). The **primary key** is the candidate key you choose; the other candidates become **alternate keys**, usually enforced with `UNIQUE`."],
            ["Surrogate key vs natural key?", "A **natural key** comes from the data (email, ISBN). A **surrogate key** is generated with no business meaning (auto-increment, UUID). Surrogates are stable and compact for joins; keep a `UNIQUE` constraint on the natural key so duplicates still cannot sneak in."]
          ]
        },
        {
          id: "views", t: "Views & materialized views", level: "mid",
          tldr: "A view is a saved query re-run on each read; a materialized view stores the result and must be refreshed.",
          points: [
            "A **view** (`CREATE VIEW v AS SELECT ...`) stores only the query. Reading it runs the query, so data is always current. The planner merges it into the outer query.",
            "Uses: hide join complexity, expose a stable interface over changing tables, and **security** (grant access to the view, not the base table; e.g. hide salary columns).",
            "Simple views (one table, no aggregates/DISTINCT/GROUP BY) are **updatable** in PostgreSQL and MySQL. `WITH CHECK OPTION` blocks writes that would vanish from the view. SQLite views are read-only unless you add `INSTEAD OF` triggers.",
            "A **materialized view** stores the result rows physically and can have its own indexes. Reads are fast, but data is stale until refreshed.",
            "PostgreSQL: `CREATE MATERIALIZED VIEW mv AS ...` and `REFRESH MATERIALIZED VIEW [CONCURRENTLY] mv`. `CONCURRENTLY` keeps the view readable during refresh but needs a unique index on it.",
            "Oracle supports fast incremental refresh with materialized view logs; SQL Server has indexed views (kept in sync automatically). **MySQL and SQLite have no materialized views**: use a summary table refreshed by a job or triggers."
          ],
          table: {
            head: ["", "View", "Materialized view", "Table"],
            rows: [
              ["Stores data", "No (query only)", "Yes (snapshot)", "Yes"],
              ["Freshness", "Always current", "As of last refresh", "Whatever you write"],
              ["Read speed", "Same as the query", "Fast, can be indexed", "Fast"],
              ["Write cost", "None", "Refresh cost", "Normal"],
              ["Typical use", "Abstraction, security", "Dashboards, heavy aggregates", "Source of truth"]
            ]
          },
          code: [
            {
              title: "A view always reflects the base table (SQLite)",
              src: `CREATE TABLE emp (name TEXT, dept TEXT, salary INT);
INSERT INTO emp VALUES ('asha','IT',90),('ben','IT',70),('chen','HR',50);

CREATE VIEW dept_stats AS
  SELECT dept, COUNT(*) AS headcount, AVG(salary) AS avg_salary
  FROM emp GROUP BY dept;

-- 'materialized' copy: a snapshot table
CREATE TABLE dept_stats_snapshot AS SELECT * FROM dept_stats;

INSERT INTO emp VALUES ('dev','HR',70);
SELECT 'view' AS src, * FROM dept_stats WHERE dept = 'HR'
UNION ALL
SELECT 'snapshot', * FROM dept_stats_snapshot WHERE dept = 'HR';`,
              out: `src       dept  headcount  avg_salary
--------  ----  ---------  ----------
view      HR    2          60.0      
snapshot  HR    1          50.0`
            },
            {
              title: "PostgreSQL materialized view (illustrative)",
              src: `CREATE MATERIALIZED VIEW daily_sales AS
  SELECT order_date, SUM(total) AS revenue, COUNT(*) AS orders
  FROM orders
  GROUP BY order_date
WITH DATA;

CREATE UNIQUE INDEX ON daily_sales (order_date);   -- required for CONCURRENTLY

-- from a scheduled job (e.g. pg_cron) every 10 minutes:
REFRESH MATERIALIZED VIEW CONCURRENTLY daily_sales;`
            }
          ],
          tips: [
            "A view does not make a slow query faster. It is the same query with a name.",
            "`SELECT *` inside a view is expanded at creation time in PostgreSQL; columns added later to the base table do not appear until you recreate the view."
          ],
          qa: [
            ["Difference between a view and a materialized view?", "A **view** is a stored query; every read re-executes it, so it is always fresh but no faster. A **materialized view** stores the query result on disk, can be indexed and reads quickly, but it is **stale until refreshed**. Use it for expensive aggregates where slight staleness is fine."],
            ["Can you insert into a view?", "Yes, if it is a **simple updatable view**: one base table, no aggregates, `DISTINCT`, `GROUP BY`, set operators or window functions. Writes go to the base table. Add `WITH CHECK OPTION` to reject rows that would not be visible through the view. Complex views need `INSTEAD OF` triggers."],
            ["How do you refresh a materialized view without blocking readers?", "In PostgreSQL, `REFRESH MATERIALIZED VIEW CONCURRENTLY mv`. It builds the new result and applies a diff, so readers see old data meanwhile. It requires a **unique index** on the materialized view and is slower than a plain refresh."],
          ]
        },
        {
          id: "procs-triggers", t: "Stored procedures, functions & triggers", level: "adv",
          tldr: "Procedures and functions put logic inside the database; triggers run it automatically on data changes.",
          points: [
            "A **stored procedure** is a named program stored in the database, called with `CALL proc(...)` (`EXEC` in SQL Server). It can run many statements and, in PostgreSQL 11+, `COMMIT`/`ROLLBACK` inside.",
            "A **function** returns a value (or a table) and is usable inside a `SELECT`. In PostgreSQL, functions cannot control transactions; that is the main reason procedures were added.",
            "A **trigger** fires `BEFORE`, `AFTER` or `INSTEAD OF` an `INSERT`/`UPDATE`/`DELETE`, per row or per statement. Uses: audit logs, derived columns, enforcing complex rules.",
            "In triggers, `NEW` is the incoming row and `OLD` is the previous row (SQL Server uses `inserted`/`deleted` tables).",
            "Pros: fewer round trips, logic close to data, one place for rules. Cons: harder to version, test and debug; vendor lock-in; hidden side effects (triggers).",
            "SQLite has triggers but **no stored procedures**; MySQL and PostgreSQL have both."
          ],
          table: {
            head: ["", "Procedure", "Function", "Trigger"],
            rows: [
              ["How invoked", "`CALL`/`EXEC`", "Inside expressions", "Automatically on an event"],
              ["Returns", "Nothing / OUT params / result sets", "A value or table", "Nothing (BEFORE can change NEW)"],
              ["Transaction control", "Yes (PostgreSQL 11+, MySQL)", "No", "No, runs in caller's transaction"],
              ["Use in SELECT", "No", "Yes", "No"]
            ]
          },
          code: [
            {
              title: "Audit trigger (SQLite)",
              src: `CREATE TABLE account (id INT PRIMARY KEY, balance INT);
CREATE TABLE audit (account_id INT, old_balance INT, new_balance INT);

CREATE TRIGGER trg_balance_audit
AFTER UPDATE OF balance ON account
FOR EACH ROW WHEN OLD.balance <> NEW.balance
BEGIN
  INSERT INTO audit VALUES (OLD.id, OLD.balance, NEW.balance);
END;

INSERT INTO account VALUES (1, 100), (2, 50);
UPDATE account SET balance = balance - 30 WHERE id = 1;
UPDATE account SET balance = balance WHERE id = 2;      -- no change, no audit row
SELECT * FROM audit;`,
              out: `account_id  old_balance  new_balance
----------  -----------  -----------
1           100          70`
            },
            {
              title: "PostgreSQL procedure with transaction control (illustrative)",
              src: `CREATE PROCEDURE transfer(src INT, dst INT, amt NUMERIC)
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE account SET balance = balance - amt WHERE id = src;
  IF (SELECT balance FROM account WHERE id = src) < 0 THEN
    RAISE EXCEPTION 'insufficient funds';
  END IF;
  UPDATE account SET balance = balance + amt WHERE id = dst;
END;
$$;

CALL transfer(1, 2, 25.00);`
            }
          ],
          tips: [
            "A trigger that updates the same table can recurse. Keep triggers small and idempotent, and document them, because they are invisible to app developers.",
            "Use `BEFORE` triggers to modify `NEW` (e.g. set `updated_at`); use `AFTER` triggers for side effects like audit rows, since the row is final."
          ],
          qa: [
            ["Difference between a stored procedure and a function?", "A **function** returns a value or table and can be used inside SQL expressions (`SELECT fn(x)`); it should not have side effects or control transactions. A **procedure** is called on its own with `CALL`, can return OUT parameters or result sets, and (PostgreSQL 11+, MySQL, SQL Server) can commit or roll back inside."],
            ["What is a trigger and when would you use one?", "A **trigger** is code the database runs automatically before or after an insert, update or delete. Good uses: audit trails, keeping `updated_at` current, enforcing rules that span tables. Avoid putting core business logic in triggers because it is hidden and hard to test."],
            ["Should business logic live in stored procedures?", "Trade-off. Procedures cut network round trips and keep data rules in one place for many apps. But they are harder to test, review, version and scale out, and lock you into one vendor. Most teams keep business logic in the application and use the database for **constraints**, plus procedures only for hot, data-heavy operations."]
          ]
        }
      ]
    },
    {
      g: "Classic interview queries",
      items: [
        {
          id: "nth-highest-dupes", t: "Nth highest salary, department max & duplicates", level: "mid",
          tldr: "The most asked SQL puzzles: rank with DENSE_RANK, find the max per group, and find or delete duplicate rows.",
          points: [
            "**Nth highest (distinct)**: `DENSE_RANK() OVER (ORDER BY salary DESC) = N`. Portable alternative: `SELECT DISTINCT salary ... ORDER BY salary DESC LIMIT 1 OFFSET N-1`.",
            "Wrap in a scalar subquery to return **NULL when there is no Nth salary** (the LeetCode requirement).",
            "Without window/LIMIT: correlated count, 'salary where exactly N-1 distinct salaries are higher'.",
            "**Second highest** classic: `SELECT MAX(salary) FROM emp WHERE salary < (SELECT MAX(salary) FROM emp)`.",
            "**Max per department with names**: join the table to `(dept, MAX(salary))` or use `RANK() OVER (PARTITION BY dept ORDER BY salary DESC) = 1` (keeps ties).",
            "**Find duplicates**: `GROUP BY` the duplicate columns `HAVING COUNT(*) > 1`. **Delete duplicates**: keep `MIN(id)` per group, or delete where `ROW_NUMBER() > 1`."
          ],
          code: [
            {
              title: "Nth highest salary (N = 2) three ways",
              src: `CREATE TABLE emp (id INT, name TEXT, dept TEXT, salary INT);
INSERT INTO emp VALUES (1,'asha','IT',100),(2,'ben','IT',90),(3,'chen','HR',90),
                       (4,'dev','HR',80),(5,'eva','Ops',70);

-- 1. DENSE_RANK (returns all people with that salary)
SELECT name, salary FROM (
  SELECT name, salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS r FROM emp
) WHERE r = 2;

-- 2. LIMIT/OFFSET in a scalar subquery: NULL if it doesn't exist
SELECT (SELECT DISTINCT salary FROM emp ORDER BY salary DESC LIMIT 1 OFFSET 1) AS second,
       (SELECT DISTINCT salary FROM emp ORDER BY salary DESC LIMIT 1 OFFSET 9) AS tenth;

-- 3. Correlated: exactly N-1 distinct salaries are higher
SELECT DISTINCT salary AS second FROM emp e
WHERE 1 = (SELECT COUNT(DISTINCT salary) FROM emp x WHERE x.salary > e.salary);`,
              out: `name  salary
----  ------
ben   90    
chen  90    
second  tenth
------  -----
90           
second
------
90`
            },
            {
              title: "Highest paid per department (ties kept)",
              src: `CREATE TABLE emp (id INT, name TEXT, dept TEXT, salary INT);
INSERT INTO emp VALUES (1,'asha','IT',100),(2,'ben','IT',100),(3,'chen','HR',90),
                       (4,'dev','HR',80),(5,'eva','Ops',70);

-- join to the per-group max
SELECT e.dept, e.name, e.salary
FROM emp e
JOIN (SELECT dept, MAX(salary) AS mx FROM emp GROUP BY dept) m
  ON m.dept = e.dept AND m.mx = e.salary
ORDER BY e.dept, e.name;`,
              out: `dept  name  salary
----  ----  ------
HR    chen  90    
IT    asha  100   
IT    ben   100   
Ops   eva   70`
            },
            {
              title: "Find and delete duplicate emails",
              src: `CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT);
INSERT INTO users (email) VALUES ('a@x.io'),('b@x.io'),('a@x.io'),('c@x.io'),('a@x.io'),('b@x.io');

SELECT email, COUNT(*) AS copies, GROUP_CONCAT(id) AS ids
FROM users GROUP BY email HAVING COUNT(*) > 1;

-- keep the lowest id per email
DELETE FROM users
WHERE id NOT IN (SELECT MIN(id) FROM users GROUP BY email);

SELECT id, email FROM users;`,
              out: `email   copies  ids  
------  ------  -----
a@x.io  3       1,3,5
b@x.io  2       2,6  
id  email 
--  ------
1   a@x.io
2   b@x.io
4   c@x.io`
            }
          ],
          tips: [
            "`ORDER BY salary DESC LIMIT 1 OFFSET 1` **without DISTINCT** returns the second row, not the second distinct salary. Ties break it.",
            "MySQL refuses `DELETE FROM t WHERE id IN (SELECT ... FROM t)` (error 1093). Wrap the subquery in a derived table or use `DELETE t1 FROM t t1 JOIN t t2 ON t1.email = t2.email AND t1.id > t2.id`.",
            "In PostgreSQL, tables without an id can be deduped by the system column `ctid`; in SQLite by `rowid`. Afterwards add a `UNIQUE` constraint so it doesn't happen again."
          ],
          qa: [
            ["Write a query for the Nth highest salary.", "`SELECT DISTINCT salary FROM (SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC) r FROM emp) t WHERE r = N;`\nUse **DENSE_RANK** so ties count once. Without window functions: `SELECT DISTINCT salary FROM emp ORDER BY salary DESC LIMIT 1 OFFSET N-1`. Wrap either in `SELECT (...)` to get NULL when it does not exist."],
            ["Find the employee(s) with the highest salary in each department.", "Either join to a grouped subquery: `JOIN (SELECT dept, MAX(salary) mx FROM emp GROUP BY dept) m ON m.dept = e.dept AND e.salary = m.mx`, or `RANK() OVER (PARTITION BY dept ORDER BY salary DESC) = 1` in a CTE. Both keep ties; use `ROW_NUMBER` if you need exactly one row."],
            ["How do you find duplicate records?", "`SELECT email, COUNT(*) FROM users GROUP BY email HAVING COUNT(*) > 1;` Group by every column that defines 'duplicate'. To see the full rows, join back or use `COUNT(*) OVER (PARTITION BY email) > 1`."],
            ["How do you delete duplicates but keep one?", "Keep the lowest id per group: `DELETE FROM users WHERE id NOT IN (SELECT MIN(id) FROM users GROUP BY email);` Or with a CTE: number rows with `ROW_NUMBER() OVER (PARTITION BY email ORDER BY id)` and delete where `rn > 1` (PostgreSQL: `DELETE ... USING`). Then add a **UNIQUE** constraint."]
          ]
        },
        {
          id: "topn-manager-running", t: "Top-N per group, employee vs manager, cumulative sums", level: "adv",
          tldr: "Rank inside partitions for top-N, self-join for manager comparisons, and window SUM for running totals.",
          points: [
            "**Top-N per group**: `ROW_NUMBER()` (exactly N) or `DENSE_RANK()` (N distinct values, ties included) partitioned by the group, filtered in an outer query.",
            "Without windows: correlated count, 'fewer than N rows in my group are bigger than me' (`(SELECT COUNT(DISTINCT x) ... WHERE x > me) < N`). PostgreSQL alternative: `LATERAL (... ORDER BY ... LIMIT N)`.",
            "**Employees earning more than their manager**: self join `emp e JOIN emp m ON e.manager_id = m.id WHERE e.salary > m.salary`.",
            "**Cumulative sum**: `SUM(x) OVER (PARTITION BY ... ORDER BY ... ROWS UNBOUNDED PRECEDING)`. Old style: self join on `b.date <= a.date` and `GROUP BY`, which is O(n²).",
            "**Percent of total**: `x * 100.0 / SUM(x) OVER ()`. **Year-over-year**: `LAG(x) OVER (ORDER BY year)`."
          ],
          code: [
            {
              title: "Top 2 salaries per department (DENSE_RANK keeps ties)",
              src: `CREATE TABLE emp (id INT, name TEXT, dept TEXT, salary INT, manager_id INT);
INSERT INTO emp VALUES (1,'asha','IT',100,NULL),(2,'ben','IT',90,1),(3,'chen','IT',90,1),
                       (4,'dev','IT',80,2),(5,'eva','HR',70,1),(6,'farid','HR',75,5),
                       (7,'gita','HR',60,5);

WITH ranked AS (
  SELECT dept, name, salary,
         DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC) AS r
  FROM emp
)
SELECT dept, name, salary, r FROM ranked WHERE r <= 2 ORDER BY dept, r, name;

-- employees who earn more than their manager
SELECT e.name AS employee, e.salary, m.name AS manager, m.salary AS mgr_salary
FROM emp e JOIN emp m ON m.id = e.manager_id
WHERE e.salary > m.salary;`,
              out: `dept  name   salary  r
----  -----  ------  -
HR    farid  75      1
HR    eva    70      2
IT    asha   100     1
IT    ben    90      2
IT    chen   90      2
employee  salary  manager  mgr_salary
--------  ------  -------  ----------
farid     75      eva      70`
            },
            {
              title: "Cumulative sum per account vs self-join version",
              src: `CREATE TABLE txn (id INT, account TEXT, day TEXT, amount INT);
INSERT INTO txn VALUES (1,'A','2026-01-01',100),(2,'A','2026-01-02',-30),(3,'B','2026-01-01',50),
                       (4,'A','2026-01-03',20),(5,'B','2026-01-04',25);

SELECT account, day, amount,
       SUM(amount) OVER (PARTITION BY account ORDER BY day, id
                         ROWS UNBOUNDED PRECEDING) AS balance
FROM txn ORDER BY account, day;

-- same result without window functions (O(n^2))
SELECT a.account, a.day, SUM(b.amount) AS balance
FROM txn a JOIN txn b ON b.account = a.account AND b.day <= a.day
GROUP BY a.id ORDER BY a.account, a.day;`,
              out: `account  day         amount  balance
-------  ----------  ------  -------
A        2026-01-01  100     100    
A        2026-01-02  -30     70     
A        2026-01-03  20      90     
B        2026-01-01  50      50     
B        2026-01-04  25      75     
account  day         balance
-------  ----------  -------
A        2026-01-01  100    
A        2026-01-02  70     
A        2026-01-03  90     
B        2026-01-01  50     
B        2026-01-04  75`
            }
          ],
          tips: [
            "Say up front whether ties should be included. It changes the answer between `ROW_NUMBER`, `RANK` and `DENSE_RANK`, and interviewers want to hear you ask.",
            "For 'top-1 per group' PostgreSQL's `DISTINCT ON (dept) ... ORDER BY dept, salary DESC` is short and fast."
          ],
          qa: [
            ["How do you get the top 3 earners in each department?", "`WITH r AS (SELECT *, DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC) rk FROM emp) SELECT * FROM r WHERE rk <= 3;` Use **DENSE_RANK** for the top 3 distinct salaries (LeetCode 185), **ROW_NUMBER** for exactly 3 people."],
            ["Find employees who earn more than their managers.", "Self join: `SELECT e.name FROM emp e JOIN emp m ON e.manager_id = m.id WHERE e.salary > m.salary;` The inner join automatically excludes people with no manager."],
            ["Top-N per group: what if the table is huge?", "Add an index on `(group_col, sort_col DESC)`. In PostgreSQL a `LATERAL` subquery with `ORDER BY ... LIMIT N` per group can then use an index seek per group instead of ranking every row. If there are few groups and many rows each, this is far faster than a window function over the full table."]
          ]
        },
        {
          id: "gaps-islands", t: "Consecutive days: gaps and islands", level: "adv",
          tldr: "Subtract a row number from a sequence; rows in the same unbroken run get the same constant, which becomes the group key.",
          points: [
            "**Islands** = runs of consecutive values (login streaks, consecutive seats, uninterrupted uptime). **Gaps** = the missing ranges between them.",
            "Trick: for consecutive dates, `date - ROW_NUMBER()` days is **constant** within a run and changes after a break. Group by that constant.",
            "Then `MIN(day)`, `MAX(day)` and `COUNT(*)` per group give each streak's start, end and length.",
            "Deduplicate first (`SELECT DISTINCT user, day`) or a double login on the same day breaks the arithmetic (or use `DENSE_RANK`).",
            "**Gaps**: `LEAD(day) OVER (ORDER BY day)` and keep rows where the next value is more than one step away.",
            "'N consecutive' questions (LeetCode 180 'Consecutive Numbers', 601 'Human Traffic'): either islands with `HAVING COUNT(*) >= N`, or compare `LAG`/`LEAD` values."
          ],
          code: [
            {
              title: "Login streaks per user",
              src: `CREATE TABLE login (user_id INT, day TEXT);
INSERT INTO login VALUES (1,'2026-05-01'),(1,'2026-05-02'),(1,'2026-05-02'),(1,'2026-05-03'),
                         (1,'2026-05-06'),(1,'2026-05-07'),(2,'2026-05-01'),(2,'2026-05-03');

WITH d AS (SELECT DISTINCT user_id, day FROM login),
g AS (
  SELECT user_id, day,
         date(day, '-' || ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY day) || ' days') AS grp
  FROM d
)
SELECT user_id, MIN(day) AS streak_start, MAX(day) AS streak_end, COUNT(*) AS days
FROM g GROUP BY user_id, grp
HAVING COUNT(*) >= 2
ORDER BY user_id, streak_start;`,
              out: `user_id  streak_start  streak_end  days
-------  ------------  ----------  ----
1        2026-05-01    2026-05-03  3   
1        2026-05-06    2026-05-07  2`
            },
            {
              title: "Missing ids (gaps) and numbers appearing 3 times in a row",
              src: `CREATE TABLE seat (id INT);
INSERT INTO seat VALUES (1),(2),(3),(7),(8),(12);

SELECT id + 1 AS gap_start, next_id - 1 AS gap_end
FROM (SELECT id, LEAD(id) OVER (ORDER BY id) AS next_id FROM seat)
WHERE next_id - id > 1;

CREATE TABLE logs (id INT, num INT);
INSERT INTO logs VALUES (1,1),(2,1),(3,1),(4,2),(5,1),(6,2),(7,2),(8,2);

SELECT DISTINCT num AS consecutive_num FROM (
  SELECT num, LAG(num) OVER (ORDER BY id) AS p1, LAG(num, 2) OVER (ORDER BY id) AS p2
  FROM logs
) WHERE num = p1 AND num = p2;`,
              out: `gap_start  gap_end
---------  -------
4          6      
9          11     
consecutive_num
---------------
1              
2`
            }
          ],
          tips: [
            "In PostgreSQL the islands key is simply `day - ROW_NUMBER() OVER (...) * INTERVAL '1 day'` (or `day - rn::int` for a `date`). In MySQL use `DATE_SUB(day, INTERVAL rn DAY)`.",
            "For integer sequences the same trick is `id - ROW_NUMBER() OVER (ORDER BY id)`.",
            "If the ids are not gap-free (e.g. LeetCode 180 with deleted ids), compare with `LAG` over the ordering column rather than self-joining on `id + 1`."
          ],
          qa: [
            ["How do you find users who logged in on 3 or more consecutive days?", "Deduplicate (user, day). Compute `grp = day - ROW_NUMBER() OVER (PARTITION BY user ORDER BY day)` days. Consecutive days share the same `grp`. Then `GROUP BY user, grp HAVING COUNT(*) >= 3`. This is the **gaps-and-islands** pattern."],
            ["Why does subtracting ROW_NUMBER from the date work?", "Inside an unbroken run, both the date and the row number increase by exactly 1 per row, so their **difference stays constant**. After a gap the date jumps by more than 1 while the row number still increases by 1, so the difference changes and a new island starts."],
            ["How do you find missing numbers in a sequence?", "Use `LEAD(id) OVER (ORDER BY id)` and keep rows where `next_id - id > 1`; the gap is `id + 1` to `next_id - 1`. To list every missing value, join to a generated series (`generate_series` in PostgreSQL, a recursive CTE elsewhere) with an anti-join."],
            ["Find numbers that appear at least 3 times consecutively.", "`LAG(num) OVER (ORDER BY id)` and `LAG(num, 2) OVER (ORDER BY id)`, keep rows where all three are equal, then `SELECT DISTINCT num`. For a variable N, use the islands trick: `id - ROW_NUMBER() OVER (PARTITION BY num ORDER BY id)` as a group key and `HAVING COUNT(*) >= N`."]
          ]
        }
      ]
    }
  ]
});
