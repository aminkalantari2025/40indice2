-- NEXUS survey responses (15-item neighborhood survey)
CREATE TABLE IF NOT EXISTS nexus_surveys (
  id TEXT PRIMARY KEY,
  geography_id TEXT NOT NULL,
  answers JSONB NOT NULL,
  scores JSONB NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS nexus_surveys_geo ON nexus_surveys(geography_id);
