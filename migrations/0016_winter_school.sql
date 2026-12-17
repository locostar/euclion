CREATE TABLE winter_school_seasons (
  organization_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
  start_year INTEGER NOT NULL,
  PRIMARY KEY (organization_id, start_year)
);
--> statement-breakpoint
CREATE TABLE winter_school_participants (
  organization_id TEXT NOT NULL,
  start_year INTEGER NOT NULL,
  student_id TEXT NOT NULL,
  grade TEXT NOT NULL,
  school TEXT NOT NULL,
  PRIMARY KEY (organization_id, start_year, student_id),
  FOREIGN KEY (organization_id, start_year) REFERENCES winter_school_seasons(organization_id, start_year) ON DELETE CASCADE,
  FOREIGN KEY (student_id, organization_id) REFERENCES students(id, organization_id) ON DELETE CASCADE
);
