-- =====================================================================
-- Freelance Marketplace Platform - MySQL 8 schema (32 tables)
-- Apply:  mysql -u root -p < database/schema.sql   (or: npm run db:setup)
-- WARNING: drops and recreates the database.
-- =====================================================================

DROP DATABASE IF EXISTS freelance_marketplace;
CREATE DATABASE freelance_marketplace CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE freelance_marketplace;

-- ---------------------------------------------------------------------
-- 1. users
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id                    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name             VARCHAR(120) NOT NULL,
  email                 VARCHAR(190) NOT NULL,
  password_hash         VARCHAR(255) NOT NULL,
  role                  ENUM('client','freelancer','admin') NOT NULL,
  avatar_url            VARCHAR(500) NULL,
  status                ENUM('active','suspended') NOT NULL DEFAULT 'active',
  email_verified        BOOLEAN NOT NULL DEFAULT FALSE,
  email_verify_token    CHAR(64) NULL,          -- SHA-256 of the emailed token
  email_verify_expires  DATETIME NULL,
  reset_token           CHAR(64) NULL,          -- SHA-256 of the emailed token
  reset_token_expires   DATETIME NULL,
  profile_completed     BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo               BOOLEAN NOT NULL DEFAULT FALSE,   -- seed/demo data marker
  last_login_at         DATETIME NULL,
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role_status (role, status),
  KEY idx_users_created (created_at)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 2. client_profiles
-- ---------------------------------------------------------------------
CREATE TABLE client_profiles (
  user_id              INT UNSIGNED PRIMARY KEY,
  company_name         VARCHAR(150) NULL,
  company_description  TEXT NULL,
  industry             VARCHAR(100) NULL,
  location             VARCHAR(150) NULL,
  phone                VARCHAR(30) NULL,
  website              VARCHAR(255) NULL,
  rating_avg           DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  rating_count         INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_cp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 3. freelancer_profiles
-- ---------------------------------------------------------------------
CREATE TABLE freelancer_profiles (
  user_id              INT UNSIGNED PRIMARY KEY,
  title                VARCHAR(150) NULL,
  bio                  TEXT NULL,
  hourly_rate          DECIMAL(10,2) NULL,
  experience_level     ENUM('entry','intermediate','expert') NOT NULL DEFAULT 'entry',
  years_experience     TINYINT UNSIGNED NOT NULL DEFAULT 0,
  experience_summary   TEXT NULL,
  availability         ENUM('available','busy','unavailable') NOT NULL DEFAULT 'available',
  location             VARCHAR(150) NULL,
  is_verified          BOOLEAN NOT NULL DEFAULT FALSE,
  rating_avg           DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  rating_count         INT UNSIGNED NOT NULL DEFAULT 0,
  completed_projects   INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_fp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT chk_fp_rate CHECK (hourly_rate IS NULL OR hourly_rate >= 0),
  KEY idx_fp_rate (hourly_rate),
  KEY idx_fp_rating (rating_avg),
  KEY idx_fp_availability (availability)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 9. job_categories (created before skills because skills reference it)
-- ---------------------------------------------------------------------
CREATE TABLE job_categories (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(100) NOT NULL,
  description  VARCHAR(255) NULL,
  icon         VARCHAR(50) NULL,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_category_name (name)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 4. skills
-- ---------------------------------------------------------------------
CREATE TABLE skills (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(100) NOT NULL,
  category_id  INT UNSIGNED NULL,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_skill_name (name),
  CONSTRAINT fk_skill_category FOREIGN KEY (category_id) REFERENCES job_categories(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 5. freelancer_skills
-- ---------------------------------------------------------------------
CREATE TABLE freelancer_skills (
  freelancer_id  INT UNSIGNED NOT NULL,
  skill_id       INT UNSIGNED NOT NULL,
  PRIMARY KEY (freelancer_id, skill_id),
  KEY idx_fs_skill (skill_id),
  CONSTRAINT fk_fs_user  FOREIGN KEY (freelancer_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_fs_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 6. portfolio_projects
-- ---------------------------------------------------------------------
CREATE TABLE portfolio_projects (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  freelancer_id  INT UNSIGNED NOT NULL,
  title          VARCHAR(150) NOT NULL,
  description    TEXT NULL,
  project_url    VARCHAR(500) NULL,
  image_url      VARCHAR(500) NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_pp_user (freelancer_id),
  CONSTRAINT fk_pp_user FOREIGN KEY (freelancer_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 7. education
-- ---------------------------------------------------------------------
CREATE TABLE education (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  freelancer_id   INT UNSIGNED NOT NULL,
  institution     VARCHAR(150) NOT NULL,
  degree          VARCHAR(150) NOT NULL,
  field_of_study  VARCHAR(150) NULL,
  start_year      SMALLINT UNSIGNED NULL,
  end_year        SMALLINT UNSIGNED NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_edu_user (freelancer_id),
  CONSTRAINT fk_edu_user FOREIGN KEY (freelancer_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT chk_edu_years CHECK (end_year IS NULL OR start_year IS NULL OR end_year >= start_year)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 8. certifications
-- ---------------------------------------------------------------------
CREATE TABLE certifications (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  freelancer_id   INT UNSIGNED NOT NULL,
  name            VARCHAR(150) NOT NULL,
  issuer          VARCHAR(150) NULL,
  issue_date      DATE NULL,
  credential_url  VARCHAR(500) NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_cert_user (freelancer_id),
  CONSTRAINT fk_cert_user FOREIGN KEY (freelancer_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 10. jobs
-- ---------------------------------------------------------------------
CREATE TABLE jobs (
  id                       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id                INT UNSIGNED NOT NULL,
  category_id              INT UNSIGNED NULL,
  title                    VARCHAR(200) NOT NULL,
  description              TEXT NOT NULL,
  experience_level         ENUM('entry','intermediate','expert') NOT NULL DEFAULT 'intermediate',
  budget_type              ENUM('fixed','hourly') NOT NULL DEFAULT 'fixed',
  budget_min               DECIMAL(12,2) NOT NULL,
  budget_max               DECIMAL(12,2) NOT NULL,
  deadline                 DATE NULL,
  delivery_days            SMALLINT UNSIGNED NULL,
  additional_requirements  TEXT NULL,
  status                   ENUM('draft','open','in_progress','completed','paused','closed','cancelled') NOT NULL DEFAULT 'draft',
  proposals_count          INT UNSIGNED NOT NULL DEFAULT 0,
  removed_by_admin         BOOLEAN NOT NULL DEFAULT FALSE,
  published_at             DATETIME NULL,
  created_at               TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at               TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_jobs_status_created (status, created_at),
  KEY idx_jobs_client (client_id),
  KEY idx_jobs_category (category_id),
  KEY idx_jobs_budget (budget_min, budget_max),
  FULLTEXT KEY ft_jobs_text (title, description),
  CONSTRAINT fk_jobs_client   FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_jobs_category FOREIGN KEY (category_id) REFERENCES job_categories(id) ON DELETE SET NULL,
  CONSTRAINT chk_jobs_budget  CHECK (budget_min >= 0 AND budget_max >= budget_min)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 11. job_skills
-- ---------------------------------------------------------------------
CREATE TABLE job_skills (
  job_id    INT UNSIGNED NOT NULL,
  skill_id  INT UNSIGNED NOT NULL,
  PRIMARY KEY (job_id, skill_id),
  KEY idx_js_skill (skill_id),
  CONSTRAINT fk_js_job   FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
  CONSTRAINT fk_js_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 12. job_attachments
-- ---------------------------------------------------------------------
CREATE TABLE job_attachments (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  job_id      INT UNSIGNED NOT NULL,
  file_name   VARCHAR(255) NOT NULL,
  file_path   VARCHAR(500) NOT NULL,
  mime_type   VARCHAR(100) NOT NULL,
  size_bytes  INT UNSIGNED NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ja_job (job_id),
  CONSTRAINT fk_ja_job FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 13. proposals
-- One *active* proposal per freelancer per job: active_key is NULL for
-- withdrawn/rejected proposals, so the unique key ignores them.
-- ---------------------------------------------------------------------
CREATE TABLE proposals (
  id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  job_id               INT UNSIGNED NOT NULL,
  freelancer_id        INT UNSIGNED NOT NULL,
  cover_letter         TEXT NOT NULL,
  bid_amount           DECIMAL(12,2) NOT NULL,
  delivery_days        SMALLINT UNSIGNED NOT NULL,
  relevant_experience  TEXT NULL,
  additional_comments  TEXT NULL,
  status               ENUM('submitted','viewed','shortlisted','accepted','rejected','withdrawn') NOT NULL DEFAULT 'submitted',
  active_key           TINYINT AS (IF(status IN ('withdrawn','rejected'), NULL, 1)) STORED,
  created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_proposal_active (job_id, freelancer_id, active_key),
  KEY idx_prop_freelancer (freelancer_id, status),
  KEY idx_prop_job_status (job_id, status),
  CONSTRAINT fk_prop_job        FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
  CONSTRAINT fk_prop_freelancer FOREIGN KEY (freelancer_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT chk_prop_bid       CHECK (bid_amount > 0 AND delivery_days > 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 14. proposal_attachments
-- ---------------------------------------------------------------------
CREATE TABLE proposal_attachments (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  proposal_id  INT UNSIGNED NOT NULL,
  file_name    VARCHAR(255) NOT NULL,
  file_path    VARCHAR(500) NOT NULL,
  mime_type    VARCHAR(100) NOT NULL,
  size_bytes   INT UNSIGNED NOT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_pa_proposal (proposal_id),
  CONSTRAINT fk_pa_proposal FOREIGN KEY (proposal_id) REFERENCES proposals(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 15. contracts
-- One non-cancelled contract per job (active_job_key is NULL when cancelled).
-- ---------------------------------------------------------------------
CREATE TABLE contracts (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  contract_number     VARCHAR(30) NOT NULL,
  job_id              INT UNSIGNED NOT NULL,
  proposal_id         INT UNSIGNED NOT NULL,
  client_id           INT UNSIGNED NOT NULL,
  freelancer_id       INT UNSIGNED NOT NULL,
  title               VARCHAR(200) NOT NULL,
  agreed_amount       DECIMAL(12,2) NOT NULL,
  start_date          DATE NULL,
  expected_end_date   DATE NULL,
  terms               TEXT NULL,
  status              ENUM('pending','active','completed','cancelled','disputed') NOT NULL DEFAULT 'pending',
  active_job_key      INT UNSIGNED AS (IF(status = 'cancelled', NULL, job_id)) STORED,
  accepted_at         DATETIME NULL,
  completed_at        DATETIME NULL,
  cancelled_at        DATETIME NULL,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_contract_number (contract_number),
  UNIQUE KEY uq_contract_proposal (proposal_id),
  UNIQUE KEY uq_contract_active_job (active_job_key),
  KEY idx_con_client (client_id, status),
  KEY idx_con_freelancer (freelancer_id, status),
  CONSTRAINT fk_con_job        FOREIGN KEY (job_id) REFERENCES jobs(id),
  CONSTRAINT fk_con_proposal   FOREIGN KEY (proposal_id) REFERENCES proposals(id),
  CONSTRAINT fk_con_client     FOREIGN KEY (client_id) REFERENCES users(id),
  CONSTRAINT fk_con_freelancer FOREIGN KEY (freelancer_id) REFERENCES users(id),
  CONSTRAINT chk_con_amount    CHECK (agreed_amount > 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 16. milestones
-- ---------------------------------------------------------------------
CREATE TABLE milestones (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  contract_id   INT UNSIGNED NOT NULL,
  title         VARCHAR(200) NOT NULL,
  description   TEXT NULL,
  deliverables  TEXT NULL,
  amount        DECIMAL(12,2) NOT NULL,
  due_date      DATE NULL,
  sequence_no   SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  status        ENUM('pending','funded','in_progress','submitted','revision_requested','approved','released','refunded') NOT NULL DEFAULT 'pending',
  funded_at     DATETIME NULL,
  started_at    DATETIME NULL,
  submitted_at  DATETIME NULL,
  approved_at   DATETIME NULL,
  released_at   DATETIME NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_ms_contract (contract_id, sequence_no),
  KEY idx_ms_status_due (status, due_date),
  CONSTRAINT fk_ms_contract FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE,
  CONSTRAINT chk_ms_amount  CHECK (amount > 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 17. milestone_submissions
-- ---------------------------------------------------------------------
CREATE TABLE milestone_submissions (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  milestone_id     INT UNSIGNED NOT NULL,
  freelancer_id    INT UNSIGNED NOT NULL,
  notes            TEXT NOT NULL,
  status           ENUM('pending_review','approved','revision_requested') NOT NULL DEFAULT 'pending_review',
  client_feedback  TEXT NULL,
  reviewed_at      DATETIME NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_sub_milestone (milestone_id),
  CONSTRAINT fk_sub_milestone  FOREIGN KEY (milestone_id) REFERENCES milestones(id) ON DELETE CASCADE,
  CONSTRAINT fk_sub_freelancer FOREIGN KEY (freelancer_id) REFERENCES users(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 18. submission_attachments
-- ---------------------------------------------------------------------
CREATE TABLE submission_attachments (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  submission_id  INT UNSIGNED NOT NULL,
  file_name      VARCHAR(255) NOT NULL,
  file_path      VARCHAR(500) NOT NULL,
  mime_type      VARCHAR(100) NOT NULL,
  size_bytes     INT UNSIGNED NOT NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_sa_submission (submission_id),
  CONSTRAINT fk_sa_submission FOREIGN KEY (submission_id) REFERENCES milestone_submissions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 19. payments  (one row per milestone funding attempt)
-- live_milestone_key blocks two live (non-failed) payments for one milestone.
-- ---------------------------------------------------------------------
CREATE TABLE payments (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  receipt_number      VARCHAR(30) NOT NULL,
  milestone_id        INT UNSIGNED NOT NULL,
  contract_id         INT UNSIGNED NOT NULL,
  client_id           INT UNSIGNED NOT NULL,
  freelancer_id       INT UNSIGNED NOT NULL,
  amount              DECIMAL(12,2) NOT NULL,
  platform_fee        DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  freelancer_amount   DECIMAL(12,2) NOT NULL,
  currency            CHAR(3) NOT NULL DEFAULT 'INR',
  gateway             ENUM('razorpay','simulated') NOT NULL,
  gateway_order_id    VARCHAR(100) NOT NULL,
  gateway_payment_id  VARCHAR(100) NULL,
  status              ENUM('pending','processing','successful','held','release_pending','released','failed','refunded') NOT NULL DEFAULT 'pending',
  failure_reason      VARCHAR(255) NULL,
  live_milestone_key  INT UNSIGNED AS (IF(status = 'failed', NULL, milestone_id)) STORED,
  paid_at             DATETIME NULL,
  released_at         DATETIME NULL,
  refunded_at         DATETIME NULL,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_pay_receipt (receipt_number),
  UNIQUE KEY uq_pay_order (gateway_order_id),
  UNIQUE KEY uq_pay_gateway_payment (gateway_payment_id),
  UNIQUE KEY uq_pay_live_milestone (live_milestone_key),
  KEY idx_pay_client (client_id, status),
  KEY idx_pay_freelancer (freelancer_id, status),
  KEY idx_pay_created (created_at),
  CONSTRAINT fk_pay_milestone  FOREIGN KEY (milestone_id) REFERENCES milestones(id),
  CONSTRAINT fk_pay_contract   FOREIGN KEY (contract_id) REFERENCES contracts(id),
  CONSTRAINT fk_pay_client     FOREIGN KEY (client_id) REFERENCES users(id),
  CONSTRAINT fk_pay_freelancer FOREIGN KEY (freelancer_id) REFERENCES users(id),
  CONSTRAINT chk_pay_amounts   CHECK (amount > 0 AND platform_fee >= 0 AND freelancer_amount >= 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 20. transactions  (ledger: every money movement recorded per user)
-- ---------------------------------------------------------------------
CREATE TABLE transactions (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  transaction_ref  VARCHAR(40) NOT NULL,
  payment_id       INT UNSIGNED NULL,
  user_id          INT UNSIGNED NULL,      -- NULL = platform account
  type             ENUM('deposit','escrow_hold','release','platform_fee','refund') NOT NULL,
  direction        ENUM('debit','credit') NOT NULL,
  amount           DECIMAL(12,2) NOT NULL,
  currency         CHAR(3) NOT NULL DEFAULT 'INR',
  status           ENUM('pending','successful','failed') NOT NULL DEFAULT 'successful',
  description      VARCHAR(255) NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_txn_ref (transaction_ref),
  KEY idx_txn_user (user_id, created_at),
  KEY idx_txn_type (type, created_at),
  CONSTRAINT fk_txn_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL,
  CONSTRAINT fk_txn_user    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_txn_amount CHECK (amount >= 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 28. disputes (created before refunds because refunds reference it)
-- ---------------------------------------------------------------------
CREATE TABLE disputes (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  contract_id       INT UNSIGNED NOT NULL,
  milestone_id      INT UNSIGNED NULL,
  raised_by         INT UNSIGNED NOT NULL,
  against_user_id   INT UNSIGNED NOT NULL,
  reason            VARCHAR(150) NOT NULL,
  description       TEXT NOT NULL,
  status            ENUM('open','under_review','awaiting_response','resolved','rejected') NOT NULL DEFAULT 'open',
  resolution        ENUM('release_to_freelancer','refund_to_client','no_action') NULL,
  resolution_notes  TEXT NULL,
  resolved_by       INT UNSIGNED NULL,
  resolved_at       DATETIME NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_dis_status (status, created_at),
  KEY idx_dis_contract (contract_id),
  CONSTRAINT fk_dis_contract  FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE,
  CONSTRAINT fk_dis_milestone FOREIGN KEY (milestone_id) REFERENCES milestones(id) ON DELETE SET NULL,
  CONSTRAINT fk_dis_raised    FOREIGN KEY (raised_by) REFERENCES users(id),
  CONSTRAINT fk_dis_against   FOREIGN KEY (against_user_id) REFERENCES users(id),
  CONSTRAINT fk_dis_resolver  FOREIGN KEY (resolved_by) REFERENCES users(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 21. refunds
-- ---------------------------------------------------------------------
CREATE TABLE refunds (
  id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payment_id         INT UNSIGNED NOT NULL,
  dispute_id         INT UNSIGNED NULL,
  amount             DECIMAL(12,2) NOT NULL,
  reason             VARCHAR(255) NOT NULL,
  gateway_refund_id  VARCHAR(100) NULL,
  status             ENUM('pending','processed','failed') NOT NULL DEFAULT 'pending',
  initiated_by       INT UNSIGNED NOT NULL,
  processed_at       DATETIME NULL,
  created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_refund_payment (payment_id),          -- one refund per payment
  UNIQUE KEY uq_refund_gateway (gateway_refund_id),
  CONSTRAINT fk_ref_payment   FOREIGN KEY (payment_id) REFERENCES payments(id),
  CONSTRAINT fk_ref_dispute   FOREIGN KEY (dispute_id) REFERENCES disputes(id) ON DELETE SET NULL,
  CONSTRAINT fk_ref_initiator FOREIGN KEY (initiated_by) REFERENCES users(id),
  CONSTRAINT chk_ref_amount   CHECK (amount > 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 22. conversations
-- ---------------------------------------------------------------------
CREATE TABLE conversations (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  job_id           INT UNSIGNED NULL,
  contract_id      INT UNSIGNED NULL,
  created_by       INT UNSIGNED NOT NULL,
  last_message_at  DATETIME NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_conv_last (last_message_at),
  CONSTRAINT fk_conv_job      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE SET NULL,
  CONSTRAINT fk_conv_contract FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE SET NULL,
  CONSTRAINT fk_conv_creator  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 23. conversation_participants
-- ---------------------------------------------------------------------
CREATE TABLE conversation_participants (
  conversation_id  INT UNSIGNED NOT NULL,
  user_id          INT UNSIGNED NOT NULL,
  last_read_at     DATETIME NULL,
  joined_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (conversation_id, user_id),
  KEY idx_cp_user (user_id),
  CONSTRAINT fk_cpart_conv FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_cpart_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 24. messages
-- ---------------------------------------------------------------------
CREATE TABLE messages (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conversation_id  INT UNSIGNED NOT NULL,
  sender_id        INT UNSIGNED NOT NULL,
  body             TEXT NULL,
  read_at          DATETIME NULL,
  created_at       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_msg_conv (conversation_id, created_at),
  KEY idx_msg_unread (conversation_id, sender_id, read_at),
  CONSTRAINT fk_msg_conv   FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_msg_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 25. message_attachments
-- ---------------------------------------------------------------------
CREATE TABLE message_attachments (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  message_id  INT UNSIGNED NOT NULL,
  file_name   VARCHAR(255) NOT NULL,
  file_path   VARCHAR(500) NOT NULL,
  mime_type   VARCHAR(100) NOT NULL,
  size_bytes  INT UNSIGNED NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ma_message (message_id),
  CONSTRAINT fk_ma_message FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 26. notifications
-- ---------------------------------------------------------------------
CREATE TABLE notifications (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  type        VARCHAR(50) NOT NULL,
  title       VARCHAR(200) NOT NULL,
  message     VARCHAR(500) NULL,
  link        VARCHAR(255) NULL,
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_notif_user (user_id, is_read, created_at),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 27. reviews
-- ---------------------------------------------------------------------
CREATE TABLE reviews (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  contract_id             INT UNSIGNED NOT NULL,
  reviewer_id             INT UNSIGNED NOT NULL,
  reviewee_id             INT UNSIGNED NOT NULL,
  rating_quality          TINYINT UNSIGNED NOT NULL,
  rating_communication    TINYINT UNSIGNED NOT NULL,
  rating_timeliness       TINYINT UNSIGNED NOT NULL,
  rating_professionalism  TINYINT UNSIGNED NOT NULL,
  rating_overall          DECIMAL(3,2) NOT NULL,
  comment                 TEXT NULL,
  is_hidden               BOOLEAN NOT NULL DEFAULT FALSE,
  moderated_by            INT UNSIGNED NULL,
  moderation_reason       VARCHAR(255) NULL,
  created_at              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_review_contract_reviewer (contract_id, reviewer_id),
  KEY idx_rev_reviewee (reviewee_id, is_hidden),
  CONSTRAINT fk_rev_contract  FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE,
  CONSTRAINT fk_rev_reviewer  FOREIGN KEY (reviewer_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_rev_reviewee  FOREIGN KEY (reviewee_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_rev_moderator FOREIGN KEY (moderated_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_rev_ratings  CHECK (
    rating_quality BETWEEN 1 AND 5 AND rating_communication BETWEEN 1 AND 5 AND
    rating_timeliness BETWEEN 1 AND 5 AND rating_professionalism BETWEEN 1 AND 5)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 29. dispute_evidence
-- ---------------------------------------------------------------------
CREATE TABLE dispute_evidence (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  dispute_id   INT UNSIGNED NOT NULL,
  user_id      INT UNSIGNED NOT NULL,
  description  TEXT NULL,
  file_name    VARCHAR(255) NULL,
  file_path    VARCHAR(500) NULL,
  mime_type    VARCHAR(100) NULL,
  size_bytes   INT UNSIGNED NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_de_dispute (dispute_id),
  CONSTRAINT fk_de_dispute FOREIGN KEY (dispute_id) REFERENCES disputes(id) ON DELETE CASCADE,
  CONSTRAINT fk_de_user    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 30. platform_settings
-- ---------------------------------------------------------------------
CREATE TABLE platform_settings (
  setting_key    VARCHAR(100) PRIMARY KEY,
  setting_value  VARCHAR(500) NOT NULL,
  description    VARCHAR(255) NULL,
  updated_by     INT UNSIGNED NULL,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_ps_user FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 31. user_verifications
-- ---------------------------------------------------------------------
CREATE TABLE user_verifications (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id        INT UNSIGNED NOT NULL,
  document_type  ENUM('government_id','certificate','portfolio','other') NOT NULL,
  document_path  VARCHAR(500) NOT NULL,
  document_name  VARCHAR(255) NOT NULL,
  notes          VARCHAR(500) NULL,
  status         ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  reviewed_by    INT UNSIGNED NULL,
  review_notes   VARCHAR(500) NULL,
  reviewed_at    DATETIME NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_uv_status (status, created_at),
  KEY idx_uv_user (user_id),
  CONSTRAINT fk_uv_user     FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_uv_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 32. activity_logs (audit trail)
-- ---------------------------------------------------------------------
CREATE TABLE activity_logs (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      INT UNSIGNED NULL,
  action       VARCHAR(100) NOT NULL,
  entity_type  VARCHAR(50) NULL,
  entity_id    INT UNSIGNED NULL,
  details      JSON NULL,
  ip_address   VARCHAR(45) NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_log_user (user_id, created_at),
  KEY idx_log_action (action, created_at),
  KEY idx_log_entity (entity_type, entity_id),
  CONSTRAINT fk_log_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;
