CREATE TABLE IF NOT EXISTS results (
  id TEXT PRIMARY KEY NOT NULL,
  customer_number TEXT,
  date_of_birth_hash TEXT CHECK (date_of_birth_hash IS NULL OR length(date_of_birth_hash) = 64),
  candidate_name TEXT NOT NULL,
  event_code TEXT NOT NULL,
  exam_date TEXT NOT NULL,
  country TEXT NOT NULL,
  exam_result TEXT NOT NULL CHECK (exam_result IN ('Pass', 'Fail', 'Pending')),
  composite_mark REAL CHECK (composite_mark IS NULL OR (composite_mark >= 0 AND composite_mark <= 100)),
  categories_awarded TEXT NOT NULL CHECK (json_valid(categories_awarded)),
  paper_results TEXT NOT NULL CHECK (json_valid(paper_results)),
  reference_hash TEXT NOT NULL UNIQUE CHECK (length(reference_hash) = 64),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS results_candidate_name_idx ON results (candidate_name);
CREATE INDEX IF NOT EXISTS results_created_at_idx ON results (created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS results_customer_number_idx ON results (customer_number);
CREATE UNIQUE INDEX IF NOT EXISTS results_lookup_idx ON results (event_code, exam_date, date_of_birth_hash);
