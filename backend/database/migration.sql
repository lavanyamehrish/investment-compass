-- backend/database/migration.sql
-- Database Migration Draft: Authentication & Authorization Integration
-- Targets: PostgreSQL-compatible databases (e.g. Supabase, Relational Cloud SQL)

BEGIN;

-- 1. Extend the core 'users' table to support RBAC role policies and source origins
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(50) DEFAULT 'USER' NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS source_system VARCHAR(100) DEFAULT 'web_signup_portal' NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS ingestion_timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL;

-- 2. Create the 'user_preferences' table to hold portfolio context hydration configs
CREATE TABLE IF NOT EXISTS user_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    alert_preferences TEXT DEFAULT '{}' NOT NULL,
    portfolio_settings TEXT DEFAULT '{}' NOT NULL,
    risk_profile VARCHAR(50) DEFAULT 'MODERATE' NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Index user_id for fast hydration context calls on launch
CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON user_preferences(user_id);

-- 3. Create 'refresh_tokens' table to support refresh rotation and explicit app logout
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(512) NOT NULL UNIQUE,
    is_revoked BOOLEAN DEFAULT FALSE NOT NULL,
    expires_at TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Index the token attribute for linear-time retrieval checks during refresh routing loops
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token ON refresh_tokens(token);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);

-- 4. Create the 'user_sessions' logging catalog for security telemetry auditing and active IP checks
CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ip_address VARCHAR(45),
    user_agent TEXT,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    login_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    last_activity_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Index to query active logins for threat auditing
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_active ON user_sessions(user_id) WHERE is_active = TRUE;

-- 5. Create 'amc_scores' table to cache AMC scores & breakdown mappings
CREATE TABLE IF NOT EXISTS amc_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    amc_id UUID NOT NULL UNIQUE REFERENCES amc_directory(id) ON DELETE CASCADE,
    overall_score DOUBLE PRECISION NOT NULL,
    performance_score DOUBLE PRECISION NOT NULL,
    risk_adjusted_score DOUBLE PRECISION NOT NULL,
    manager_stability_score DOUBLE PRECISION NOT NULL,
    expense_score DOUBLE PRECISION NOT NULL,
    aum_growth_score DOUBLE PRECISION NOT NULL,
    pros TEXT DEFAULT '[]' NOT NULL,
    cons TEXT DEFAULT '[]' NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_amc_scores_amc_id ON amc_scores(amc_id);

COMMIT;
