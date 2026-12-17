CREATE TABLE guardian_invitation (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  code_hash TEXT NOT NULL UNIQUE,
  created_by TEXT REFERENCES user(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER,
  consumed_by TEXT REFERENCES user(id) ON DELETE SET NULL,
  revoked_at INTEGER,
  FOREIGN KEY (student_id, organization_id) REFERENCES students(id, organization_id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX guardian_invitation_student_idx ON guardian_invitation (organization_id, student_id);
--> statement-breakpoint
CREATE TABLE guardian_student (
  organization_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  guardian_user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  linked_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, student_id, guardian_user_id),
  FOREIGN KEY (student_id, organization_id) REFERENCES students(id, organization_id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX guardian_student_user_idx ON guardian_student (guardian_user_id);
--> statement-breakpoint
CREATE TABLE guardian_claim_limit (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  window_start INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TRIGGER guardian_invitation_on_claim AFTER UPDATE OF consumed_at ON guardian_invitation
WHEN OLD.consumed_at IS NULL AND NEW.consumed_at IS NOT NULL
BEGIN
  INSERT INTO guardian_student (organization_id, student_id, guardian_user_id, linked_at)
  VALUES (NEW.organization_id, NEW.student_id, NEW.consumed_by, NEW.consumed_at);
END;
