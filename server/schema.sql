-- Rtiqa World — PostgreSQL / Supabase Compatible Relational Schema
-- Aligned with existing Rtiqa Ktor contracts (docs/INTEGRATION.md)
-- Safe, normalized, child-privacy-first (no email/phone/GPS required).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS explorer_accounts (
  id VARCHAR(16) PRIMARY KEY,
  display_name VARCHAR(24) NOT NULL,
  country_code CHAR(2) NOT NULL DEFAULT 'GL',
  age_bracket VARCHAR(12) NOT NULL CHECK (age_bracket IN ('child', 'teen', 'adult')),
  safe_mode BOOLEAN NOT NULL DEFAULT TRUE,
  rating INT NOT NULL DEFAULT 1000 CHECK (rating >= 800),
  season_xp INT NOT NULL DEFAULT 0 CHECK (season_xp >= 0),
  wins INT NOT NULL DEFAULT 0 CHECK (wins >= 0),
  matches_played INT NOT NULL DEFAULT 0 CHECK (matches_played >= 0),
  duels_won INT NOT NULL DEFAULT 0 CHECK (duels_won >= 0),
  rescues INT NOT NULL DEFAULT 0 CHECK (rescues >= 0),
  external_rtiqa_account_id VARCHAR(128) UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS explorer_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  account_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  device_label VARCHAR(48),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
  status VARCHAR(16) NOT NULL CHECK (status IN ('open', 'active', 'completed'))
);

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
  reporter_account_id VARCHAR(16) REFERENCES explorer_accounts(id) ON DELETE SET NULL,
  category VARCHAR(32) NOT NULL DEFAULT 'general',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS explorer_education_progress (
  account_id VARCHAR(16) PRIMARY KEY REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  completed_rigs JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed_grand_adventures JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlocked_hidden_labs JSONB NOT NULL DEFAULT '[]'::jsonb,
  rare_tools JSONB NOT NULL DEFAULT '[]'::jsonb,
  verified_xp INT NOT NULL DEFAULT 0 CHECK (verified_xp >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS learning_verification_logs (
  challenge_id VARCHAR(64) PRIMARY KEY,
  account_id VARCHAR(16) NOT NULL REFERENCES explorer_accounts(id) ON DELETE CASCADE,
  kind VARCHAR(24) NOT NULL CHECK (kind IN ('grand_stage', 'rig_calibration', 'knowledge_node')),
  target_id VARCHAR(64) NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  xp_awarded INT NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

