-- Freelance Marketplace Platform - MySQL 8 schema
-- Run with: npm run db:init   (from repo root or /server)

CREATE DATABASE IF NOT EXISTS freelance_marketplace CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE freelance_marketplace;

-- ---------- Users & profiles ----------
CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(120)  NOT NULL,
  email         VARCHAR(190)  NOT NULL UNIQUE,
  password_hash VARCHAR(255)  NOT NULL,
  role          ENUM('client','freelancer','admin') NOT NULL,
  avatar_url    VARCHAR(500),
  is_verified   BOOLEAN NOT NULL DEFAULT FALSE,
  status        ENUM('active','suspended') NOT NULL DEFAULT 'active',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS freelancer_profiles (
  user_id         INT UNSIGNED PRIMARY KEY,
  title           VARCHAR(150),
  bio             TEXT,
  hourly_rate     DECIMAL(10,2),
  experience_level ENUM('entry','intermediate','expert') DEFAULT 'entry',
  portfolio_url   VARCHAR(500),
  rating_avg      DECIMAL(3,2) NOT NULL DEFAULT 0,
  rating_count    INT UNSIGNED NOT NULL DEFAULT 0,
  jobs_completed  INT UNSIGNED NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS client_profiles (
  user_id       INT UNSIGNED PRIMARY KEY,
  company_name  VARCHAR(150),
  website       VARCHAR(255),
  bio           TEXT,
  rating_avg    DECIMAL(3,2) NOT NULL DEFAULT 0,
  rating_count  INT UNSIGNED NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS categories (
  id    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name  VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS skills (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL UNIQUE,
  category_id INT UNSIGNED,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS user_skills (
  user_id  INT UNSIGNED NOT NULL,
  skill_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, skill_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
);

-- ---------- Jobs ----------
CREATE TABLE IF NOT EXISTS jobs (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id     INT UNSIGNED NOT NULL,
  category_id   INT UNSIGNED,
  title         VARCHAR(200) NOT NULL,
  description   TEXT NOT NULL,
  budget_type   ENUM('fixed','hourly') NOT NULL DEFAULT 'fixed',
  budget_min    DECIMAL(12,2),
  budget_max    DECIMAL(12,2),
  experience_level ENUM('entry','intermediate','expert'),
  deadline      DATE,
  visibility    ENUM('draft','published','paused','closed') NOT NULL DEFAULT 'draft',
  status        ENUM('open','in_progress','completed','cancelled') NOT NULL DEFAULT 'open',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
  FULLTEXT KEY ft_jobs (title, description)
);

CREATE TABLE IF NOT EXISTS job_skills (
  job_id   INT UNSIGNED NOT NULL,
  skill_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (job_id, skill_id),
  FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
  FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS attachments (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_type   ENUM('job','submission','message','dispute') NOT NULL,
  owner_id     INT UNSIGNED NOT NULL,
  uploaded_by  INT UNSIGNED NOT NULL,
  file_name    VARCHAR(255) NOT NULL,
  file_url     VARCHAR(500) NOT NULL,
  mime_type    VARCHAR(100),
  size_bytes   INT UNSIGNED,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_owner (owner_type, owner_id),
  FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE CASCADE
);

-- ---------- Proposals ----------
CREATE TABLE IF NOT EXISTS proposals (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  job_id         INT UNSIGNED NOT NULL,
  freelancer_id  INT UNSIGNED NOT NULL,
  cover_letter   TEXT NOT NULL,
  bid_amount     DECIMAL(12,2) NOT NULL,
  delivery_days  INT UNSIGNED NOT NULL,
  status         ENUM('submitted','viewed','shortlisted','accepted','declined','withdrawn') NOT NULL DEFAULT 'submitted',
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_job_freelancer (job_id, freelancer_id),
  FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
  FOREIGN KEY (freelancer_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ---------- Contracts & milestones ----------
CREATE TABLE IF NOT EXISTS contracts (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  job_id         INT UNSIGNED NOT NULL,
  proposal_id    INT UNSIGNED NOT NULL UNIQUE,
  client_id      INT UNSIGNED NOT NULL,
  freelancer_id  INT UNSIGNED NOT NULL,
  title          VARCHAR(200) NOT NULL,
  total_amount   DECIMAL(12,2) NOT NULL,
  status         ENUM('active','completed','cancelled','disputed') NOT NULL DEFAULT 'active',
  started_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at       TIMESTAMP NULL,
  FOREIGN KEY (job_id) REFERENCES jobs(id),
  FOREIGN KEY (proposal_id) REFERENCES proposals(id),
  FOREIGN KEY (client_id) REFERENCES users(id),
  FOREIGN KEY (freelancer_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS milestones (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  contract_id  INT UNSIGNED NOT NULL,
  title        VARCHAR(200) NOT NULL,
  description  TEXT,
  amount       DECIMAL(12,2) NOT NULL,
  due_date     DATE,
  sort_order   INT UNSIGNED NOT NULL DEFAULT 1,
  status       ENUM('pending','funded','submitted','revision_requested','approved','paid','refunded') NOT NULL DEFAULT 'pending',
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS submissions (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  milestone_id  INT UNSIGNED NOT NULL,
  freelancer_id INT UNSIGNED NOT NULL,
  notes         TEXT,
  status        ENUM('pending_review','approved','revision_requested') NOT NULL DEFAULT 'pending_review',
  client_feedback TEXT,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (milestone_id) REFERENCES milestones(id) ON DELETE CASCADE,
  FOREIGN KEY (freelancer_id) REFERENCES users(id)
);

-- ---------- Payments / escrow ----------
CREATE TABLE IF NOT EXISTS transactions (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  milestone_id   INT UNSIGNED,
  contract_id    INT UNSIGNED,
  payer_id       INT UNSIGNED,
  payee_id       INT UNSIGNED,
  type           ENUM('deposit','release','refund','fee') NOT NULL,
  amount         DECIMAL(12,2) NOT NULL,
  status         ENUM('pending','held','released','refunded','failed') NOT NULL DEFAULT 'pending',
  gateway_ref    VARCHAR(255),
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (milestone_id) REFERENCES milestones(id) ON DELETE SET NULL,
  FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE SET NULL,
  FOREIGN KEY (payer_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (payee_id) REFERENCES users(id) ON DELETE SET NULL
);

-- ---------- Messaging & notifications ----------
CREATE TABLE IF NOT EXISTS conversations (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id      INT UNSIGNED NOT NULL,
  freelancer_id  INT UNSIGNED NOT NULL,
  job_id         INT UNSIGNED,
  contract_id    INT UNSIGNED,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (freelancer_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE SET NULL,
  FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conversation_id  INT UNSIGNED NOT NULL,
  sender_id        INT UNSIGNED NOT NULL,
  body             TEXT,
  read_at          TIMESTAMP NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notifications (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  type        VARCHAR(50) NOT NULL,   -- proposal_received, milestone_approved, payment_released, ...
  title       VARCHAR(200) NOT NULL,
  body        VARCHAR(500),
  link        VARCHAR(255),
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_unread (user_id, is_read),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ---------- Reviews ----------
CREATE TABLE IF NOT EXISTS reviews (
  id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  contract_id          INT UNSIGNED NOT NULL,
  reviewer_id          INT UNSIGNED NOT NULL,
  reviewee_id          INT UNSIGNED NOT NULL,
  rating_quality       TINYINT UNSIGNED NOT NULL,
  rating_communication TINYINT UNSIGNED NOT NULL,
  rating_timeliness    TINYINT UNSIGNED NOT NULL,
  rating_overall       DECIMAL(3,2) NOT NULL,
  comment              TEXT,
  is_hidden            BOOLEAN NOT NULL DEFAULT FALSE,
  created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_contract_reviewer (contract_id, reviewer_id),
  FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewer_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewee_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ---------- Admin ----------
CREATE TABLE IF NOT EXISTS disputes (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  contract_id  INT UNSIGNED NOT NULL,
  milestone_id INT UNSIGNED,
  raised_by    INT UNSIGNED NOT NULL,
  reason       TEXT NOT NULL,
  status       ENUM('open','under_review','resolved_release','resolved_refund','closed') NOT NULL DEFAULT 'open',
  resolution_notes TEXT,
  resolved_by  INT UNSIGNED,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at  TIMESTAMP NULL,
  FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE,
  FOREIGN KEY (milestone_id) REFERENCES milestones(id) ON DELETE SET NULL,
  FOREIGN KEY (raised_by) REFERENCES users(id),
  FOREIGN KEY (resolved_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS platform_settings (
  setting_key   VARCHAR(100) PRIMARY KEY,
  setting_value VARCHAR(500) NOT NULL,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED,
  action      VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50),
  entity_id   INT UNSIGNED,
  meta        JSON,
  ip_address  VARCHAR(45),
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);
