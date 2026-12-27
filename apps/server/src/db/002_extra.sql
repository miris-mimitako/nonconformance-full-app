CREATE TABLE IF NOT EXISTS demo_evidence (evidence_id VARCHAR PRIMARY KEY, case_id VARCHAR NOT NULL, name VARCHAR NOT NULL, location VARCHAR NOT NULL, memo VARCHAR NOT NULL, version_label VARCHAR NOT NULL, sha256 VARCHAR NOT NULL, fixed_at VARCHAR NOT NULL, created_by VARCHAR NOT NULL);
CREATE TABLE IF NOT EXISTS workflow_epochs (case_id VARCHAR NOT NULL, generation INTEGER NOT NULL, started_at VARCHAR NOT NULL, PRIMARY KEY(case_id,generation));
CREATE TABLE IF NOT EXISTS event_meta (event_id VARCHAR PRIMARY KEY, time_precision VARCHAR NOT NULL, estimate_end VARCHAR, source_detail VARCHAR NOT NULL);
CREATE TABLE IF NOT EXISTS case_occurrence_window (case_id VARCHAR PRIMARY KEY, estimate_end VARCHAR NOT NULL);
