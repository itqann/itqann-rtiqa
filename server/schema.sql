-- Rtiqa World — PostgreSQL / Supabase Compatible Relational Schema
-- Complete normalized schema covering all active game, education, safety, social, and anti-cheat systems.
-- Safe, child-privacy-first (no email/phone/GPS required).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS explorer_accounts (
  id VARCHAR(16) PRIMARY KEY,
  handle VARCHAR(24) UNIQUE,
  password_hash TEXT,
  recovery_code_hash TEXT,
  is_permanent BOOLEAN NOT NULL DEFAULT FALSE,
  display_name VARCHAR(24) NOT NULL,
  country_code CHAR(2) NOT NULL DEFAULT 'GL',
  age_bracket VARCHAR(12) NOT NULL CHECK (age_bracket IN ('child', 'teen', 'adult')),
  safe_mode BOOLEAN NOT NULL DEFAULT TRUE,
  moderation_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  chat_muted_until TIMESTAMPTZ,
  rating INT NOT NULL DEFAULT 1000 CHECK (rating >= 800),
  season_xp INT NOT NULL DEFAULT 0 CHECK (season_xp >= 0),
  wins INT NOT NULL DEFAULT 0 CHECK (wins >= 0),
  matches_played INT NOT NULL DEFAULT 0 CHECK (matches_played >= 0),
  duels_won INT NOT NULL DEFAULT 0 CHECK (duels_won >= 0),
  rescues INT NOT NULL DEFAULT 0 CHECK (rescues >= 0),
  club_id VARCHAR(24),
  external_rtiqa_account_id VARCHAR(128) UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE explorer_accounts ADD COLUMN IF NOT EXISTS handle VARCHAR(24) UNIQUE;
ALTER TABLE explorer_accounts ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE explorer_accounts ADD COLUMN IF NOT EXISTS recovery_code_hash TEXT;
ALTER TABLE explorer_accounts ADD COLUMN IF NOT EXISTS is_permanent BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE explorer_accounts ADD COLUMN IF NOT EXISTS moderation_flagged BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE explorer_accounts ADD COLUMN IF NOT EXISTS chat_muted_until TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS explorer_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  account_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  device_label VARCHAR(48),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sessions_account ON explorer_sessions (account_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON explorer_sessions (expires_at);

CREATE TABLE IF NOT EXISTS explorer_profile_state (
  account_id VARCHAR(16) PRIMARY KEY REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  practice_xp INT NOT NULL DEFAULT 0 CHECK (practice_xp >= 0),
  coins INT NOT NULL DEFAULT 160 CHECK (coins >= 0),
  gems INT NOT NULL DEFAULT 10 CHECK (gems >= 0),
  appearance JSONB NOT NULL DEFAULT '{}'::jsonb,
  home_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS clubs (
  id VARCHAR(24) PRIMARY KEY,
  name VARCHAR(40) NOT NULL,
  tag VARCHAR(6) NOT NULL,
  description VARCHAR(160) NOT NULL DEFAULT '',
  total_rating INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS club_members (
  club_id VARCHAR(24) NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  account_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  role VARCHAR(16) NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'officer', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (club_id, account_id)
);

CREATE TABLE IF NOT EXISTS friendships (
  account_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  friend_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (account_id <> friend_id),
  PRIMARY KEY (account_id, friend_id)
);

CREATE TABLE IF NOT EXISTS friend_requests (
  requester_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  target_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  status VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (requester_id <> target_id),
  PRIMARY KEY (requester_id, target_id)
);

CREATE TABLE IF NOT EXISTS blocked_users (
  account_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  blocked_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (account_id <> blocked_id),
  PRIMARY KEY (account_id, blocked_id)
);

CREATE TABLE IF NOT EXISTS tournaments (
  id VARCHAR(40) PRIMARY KEY,
  title_ar VARCHAR(120) NOT NULL,
  title_en VARCHAR(120) NOT NULL,
  mode VARCHAR(12) NOT NULL CHECK (mode IN ('solo', 'duo', 'squad', 'explore')),
  map_id VARCHAR(20) NOT NULL CHECK (map_id IN ('metropolis', 'island')),
  starts_at TIMESTAMPTZ NOT NULL,
  prize_badge_ar VARCHAR(100) NOT NULL,
  prize_badge_en VARCHAR(100) NOT NULL,
  max_participants INT NOT NULL CHECK (max_participants > 0),
  status VARCHAR(16) NOT NULL CHECK (status IN ('open', 'active', 'completed')),
  age_cohort VARCHAR(16) NOT NULL DEFAULT 'all' CHECK (age_cohort IN ('child', 'teen_adult', 'all')),
  completed_at TIMESTAMPTZ,
  winners_json JSONB NOT NULL DEFAULT '[]'::jsonb
);
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS age_cohort VARCHAR(16) NOT NULL DEFAULT 'all';
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS winners_json JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS tournament_registrations (
  tournament_id VARCHAR(40) NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  account_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tournament_id, account_id)
);

-- Server-authoritative match results with strict idempotency
CREATE TABLE IF NOT EXISTS match_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key VARCHAR(80) NOT NULL UNIQUE,
  account_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  room_code VARCHAR(16),
  mode VARCHAR(12) NOT NULL CHECK (mode IN ('solo', 'duo', 'squad', 'explore')),
  map_id VARCHAR(20) NOT NULL DEFAULT 'metropolis',
  victory BOOLEAN NOT NULL DEFAULT FALSE,
  placement INT NOT NULL DEFAULT 1,
  duels_won INT NOT NULL DEFAULT 0 CHECK (duels_won BETWEEN 0 AND 20),
  rescues INT NOT NULL DEFAULT 0 CHECK (rescues BETWEEN 0 AND 12),
  counters_triggered INT NOT NULL DEFAULT 0 CHECK (counters_triggered BETWEEN 0 AND 40),
  verified_xp INT NOT NULL DEFAULT 0 CHECK (verified_xp BETWEEN 0 AND 800),
  rating_delta INT NOT NULL DEFAULT 0 CHECK (rating_delta BETWEEN -40 AND 80),
  server_authoritative BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS processed_sync_keys (
  idempotency_key VARCHAR(80) PRIMARY KEY,
  account_id VARCHAR(16) REFERENCES explorer_accounts(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sync_keys_expires ON processed_sync_keys (expires_at);

CREATE INDEX IF NOT EXISTS idx_accounts_leaderboard ON explorer_accounts (rating DESC, season_xp DESC);
CREATE INDEX IF NOT EXISTS idx_match_records_account ON match_records (account_id, created_at DESC);

CREATE TABLE IF NOT EXISTS daily_completions (
  account_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  event_id VARCHAR(40) NOT NULL,
  day_key DATE NOT NULL DEFAULT CURRENT_DATE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (account_id, event_id, day_key)
);

CREATE TABLE IF NOT EXISTS safety_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_account_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  target_account_id VARCHAR(16) REFERENCES explorer_accounts(id) ON DELETE SET NULL,
  room_code VARCHAR(16),
  category VARCHAR(32) NOT NULL CHECK (category IN ('harassment', 'inappropriate_name', 'cheating', 'privacy', 'unsafe_behavior', 'other')),
  reason VARCHAR(320) NOT NULL DEFAULT '',
  reporter_ip_hash CHAR(64),
  priority VARCHAR(12) NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'high')),
  status VARCHAR(16) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
  moderator_note VARCHAR(320) NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE safety_reports ADD COLUMN IF NOT EXISTS reporter_ip_hash CHAR(64);
ALTER TABLE safety_reports ADD COLUMN IF NOT EXISTS priority VARCHAR(12) NOT NULL DEFAULT 'normal';
CREATE INDEX IF NOT EXISTS idx_safety_reports_status ON safety_reports (status, created_at DESC);

CREATE TABLE IF NOT EXISTS safety_appeals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  reason VARCHAR(320) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'upheld', 'overturned')),
  moderator_note VARCHAR(320) NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_safety_appeals_status ON safety_appeals (status, created_at DESC);

CREATE TABLE IF NOT EXISTS explorer_education_progress (
  account_id VARCHAR(16) PRIMARY KEY REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  completed_rigs JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed_grand_adventures JSONB NOT NULL DEFAULT '[]'::jsonb,
  grand_adventure_progress JSONB NOT NULL DEFAULT '{"completedStageKeys":[],"completedAdventureIds":[],"discoveredSecrets":[],"unlockedHiddenLabs":[]}'::jsonb,
  knowledge_node_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlocked_hidden_labs JSONB NOT NULL DEFAULT '[]'::jsonb,
  rare_tools JSONB NOT NULL DEFAULT '[]'::jsonb,
  verified_xp INT NOT NULL DEFAULT 0 CHECK (verified_xp >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS learning_verification_logs (
  challenge_id VARCHAR(64) PRIMARY KEY,
  account_id VARCHAR(16) REFERENCES explorer_accounts(id) ON DELETE SET NULL,
  kind VARCHAR(24) NOT NULL CHECK (kind IN ('grand_stage', 'rig_calibration', 'knowledge_node')),
  target_id VARCHAR(64) NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  xp_awarded INT NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE learning_verification_logs ALTER COLUMN account_id DROP NOT NULL;
ALTER TABLE learning_verification_logs DROP CONSTRAINT IF EXISTS learning_verification_logs_account_id_fkey;
ALTER TABLE learning_verification_logs
  ADD CONSTRAINT learning_verification_logs_account_id_fkey
  FOREIGN KEY (account_id) REFERENCES explorer_accounts(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS global_events (
  id VARCHAR(40) PRIMARY KEY,
  title_ar VARCHAR(120) NOT NULL,
  title_en VARCHAR(120) NOT NULL,
  desc_ar VARCHAR(300) NOT NULL,
  desc_en VARCHAR(300) NOT NULL,
  goal INT NOT NULL CHECK (goal > 0),
  progress INT NOT NULL DEFAULT 0 CHECK (progress >= 0),
  reward_coins INT NOT NULL DEFAULT 0,
  reward_xp INT NOT NULL DEFAULT 0,
  contributors JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS city_incidents (
  id VARCHAR(40) PRIMARY KEY,
  title_ar VARCHAR(120) NOT NULL,
  title_en VARCHAR(120) NOT NULL,
  desc_ar VARCHAR(300) NOT NULL,
  desc_en VARCHAR(300) NOT NULL,
  district_ar VARCHAR(80) NOT NULL,
  district_en VARCHAR(80) NOT NULL,
  x REAL NOT NULL,
  z REAL NOT NULL,
  color_hex VARCHAR(16) NOT NULL DEFAULT '#38bdf8',
  goal INT NOT NULL CHECK (goal > 0),
  progress INT NOT NULL DEFAULT 0 CHECK (progress >= 0),
  solutions JSONB NOT NULL DEFAULT '[]'::jsonb,
  contributors JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arena_robots (
  id VARCHAR(40) PRIMARY KEY,
  owner_account_id VARCHAR(16) REFERENCES explorer_accounts(id) ON DELETE SET NULL,
  owner_name VARCHAR(40) NOT NULL,
  country_code CHAR(2) NOT NULL DEFAULT 'GL',
  robot_name VARCHAR(40) NOT NULL,
  level INT NOT NULL DEFAULT 1 CHECK (level >= 1),
  stat_int INT NOT NULL DEFAULT 20 CHECK (stat_int BETWEEN 10 AND 80),
  stat_agi INT NOT NULL DEFAULT 20 CHECK (stat_agi BETWEEN 10 AND 80),
  stat_coop INT NOT NULL DEFAULT 20 CHECK (stat_coop BETWEEN 10 AND 80),
  behavior VARCHAR(24) NOT NULL,
  policy JSONB NOT NULL DEFAULT '{}'::jsonb,
  rating INT NOT NULL DEFAULT 1000 CHECK (rating >= 800),
  wins INT NOT NULL DEFAULT 0 CHECK (wins >= 0),
  is_seed BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS anti_cheat_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  event_type VARCHAR(40) NOT NULL,
  detail VARCHAR(200) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_anticheat_account ON anti_cheat_events (account_id, created_at DESC);

CREATE TABLE IF NOT EXISTS world_feed (
  id VARCHAR(40) PRIMARY KEY,
  kind VARCHAR(16) NOT NULL CHECK (kind IN ('match', 'relic', 'room', 'club')),
  actor_name VARCHAR(40) NOT NULL,
  text_ar VARCHAR(160) NOT NULL,
  text_en VARCHAR(160) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_world_feed_created ON world_feed (created_at DESC);
