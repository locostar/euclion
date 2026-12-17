CREATE TABLE platform_subscription (
  organization_id TEXT PRIMARY KEY NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
  plan TEXT NOT NULL CHECK (plan IN ('trial', 'monthly', 'yearly')),
  status TEXT NOT NULL CHECK (status IN ('trial', 'active', 'expired', 'canceled')),
  starts_on TEXT NOT NULL,
  ends_on TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  updated_by TEXT NOT NULL REFERENCES user(id)
);
--> statement-breakpoint
CREATE TABLE platform_site_content (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  intro_headline TEXT NOT NULL,
  intro_subheadline TEXT NOT NULL,
  intro_description TEXT NOT NULL,
  monthly_price INTEGER NOT NULL CHECK (monthly_price >= 0),
  yearly_price INTEGER NOT NULL CHECK (yearly_price >= 0),
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
INSERT INTO platform_site_content (id, intro_headline, intro_subheadline, intro_description, monthly_price, yearly_price, updated_at)
VALUES (1, '바쁜 학원의 하루,', '유클리온과 함께.', '학생부터 수업, 수강료까지. 흩어진 학원 업무를 한곳에서 관리하세요.', 10000, 100000, 0);
--> statement-breakpoint
CREATE TABLE platform_member_suspension (
  organization_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL,
  role TEXT NOT NULL,
  member_created_at INTEGER NOT NULL,
  suspended_at INTEGER NOT NULL,
  suspended_by TEXT NOT NULL REFERENCES user(id),
  PRIMARY KEY (organization_id, user_id)
);
--> statement-breakpoint
CREATE TABLE platform_audit (
  id TEXT PRIMARY KEY NOT NULL,
  actor_id TEXT NOT NULL REFERENCES user(id),
  action TEXT NOT NULL,
  organization_id TEXT REFERENCES organization(id) ON DELETE SET NULL,
  target_id TEXT,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX platform_audit_time_idx ON platform_audit (created_at DESC);
--> statement-breakpoint
CREATE TRIGGER platform_suspend_member AFTER INSERT ON platform_member_suspension
BEGIN
  DELETE FROM member WHERE id = NEW.member_id AND organization_id = NEW.organization_id AND user_id = NEW.user_id;
  UPDATE session SET active_organization_id = NULL WHERE user_id = NEW.user_id AND active_organization_id = NEW.organization_id;
  INSERT INTO platform_audit (id, actor_id, action, organization_id, target_id, created_at)
  VALUES (lower(hex(randomblob(16))), NEW.suspended_by, 'member_suspended', NEW.organization_id, NEW.user_id, NEW.suspended_at);
END;
--> statement-breakpoint
CREATE TRIGGER platform_block_suspended_member BEFORE INSERT ON member
WHEN EXISTS (SELECT 1 FROM platform_member_suspension s WHERE s.organization_id = NEW.organization_id AND s.user_id = NEW.user_id)
BEGIN
  SELECT RAISE(ABORT, 'ACADEMY_MEMBER_SUSPENDED');
END;
--> statement-breakpoint
CREATE TRIGGER platform_block_suspended_member_update BEFORE UPDATE OF organization_id, user_id ON member
WHEN EXISTS (SELECT 1 FROM platform_member_suspension s WHERE s.organization_id = NEW.organization_id AND s.user_id = NEW.user_id)
BEGIN
  SELECT RAISE(ABORT, 'ACADEMY_MEMBER_SUSPENDED');
END;
