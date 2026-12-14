CREATE TABLE members (
  digest TEXT PRIMARY KEY,
  space TEXT NOT NULL,
  id TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK(role IN ('author','illustrator')),
  expires INTEGER NOT NULL,
  book INTEGER,
  artwork INTEGER,
  note INTEGER,
  selected INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX by_space ON members(space, role);
--> statement-breakpoint
CREATE INDEX by_expiry ON members(expires);
