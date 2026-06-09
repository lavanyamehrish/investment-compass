/**
 * Production-ready PostgreSQL 16+ DDL Script and Metadata
 * Designed for "Investment Compass" Mutual Fund & AMC Intelligence Platform
 */

export interface DdlTable {
  tableName: string;
  layerName: string;
  description: string;
  ddl: string;
}

export const EXTENSIONS_DDL = `-- =========================================================================
-- INVESTMENT COMPASS: DATABASE INITIALIZATION & EXTENSIONS
-- Required for high-throughput, fuzzy search, time-series, and crypto hashes
-- =========================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";          -- UUID generations
CREATE EXTENSION IF NOT EXISTS "pgcrypto";           -- Cryptographic hashes and gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "pg_trgm";            -- Trigram matching for fuzzy name search
CREATE EXTENSION IF NOT EXISTS "btree_gin";          -- Composite GIN indexes for low-cardinality values
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements"; -- Query performance tuning and bottlenecks monitoring
`;

export const INVESTMENT_TABLES: DdlTable[] = [
  // --- USER & PERSONALIZATION ---
  {
    tableName: "users",
    layerName: "User & Personalization Layer",
    description: "Core table for user logins and states. Utilizes UUID keys and tracks ETL lineage.",
    ddl: `CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'web_signup_portal',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_email_format CHECK (email ~* '^[A-Za-z0-9._%-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,4}$')
);`
  },
  {
    tableName: "user_profiles",
    layerName: "User & Personalization Layer",
    description: "Personal and tax profile details. Connects directly to core user entity.",
    ddl: `CREATE TABLE user_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    pan_number VARCHAR(10) UNIQUE,
    tax_status VARCHAR(50) NOT NULL DEFAULT 'RESIDENT_INDIVIDUAL',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'kyc_system',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_pan_format CHECK (pan_number IS NULL OR pan_number ~ '^[A-Z]{5}[0-9]{4}[A-Z]{1}$')
);`
  },
  {
    tableName: "user_preferences",
    layerName: "User & Personalization Layer",
    description: "Maintains notification triggers, UI settings, and communication channels.",
    ddl: `CREATE TABLE user_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    preferred_currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    email_alerts BOOLEAN NOT NULL DEFAULT TRUE,
    push_notifications BOOLEAN NOT NULL DEFAULT FALSE,
    weekly_digest BOOLEAN NOT NULL DEFAULT TRUE,
    risk_assessment_consent BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'preferences_engine',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);`
  },
  {
    tableName: "watchlists",
    layerName: "User & Personalization Layer",
    description: "Custom user tracking groupings for favorite funds, stocks, or themes.",
    ddl: `CREATE TABLE watchlists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'user_portal',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_user_watchlist_name UNIQUE(user_id, name)
);`
  },
  {
    tableName: "alerts",
    layerName: "User & Personalization Layer",
    description: "Supports alert threshold triggers based on NAV value, circular updates, or ratings shifts.",
    ddl: `CREATE TABLE alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    alert_type VARCHAR(100) NOT NULL, -- 'NAV_DROP', 'RATING_CHANGE', 'REGULATORY_ALERT'
    trigger_criteria JSONB NOT NULL,    -- Trigger criteria parameters (e.g. {"threshold": -5.0})
    is_triggered BOOLEAN NOT NULL DEFAULT FALSE,
    triggered_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'notification_hub',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);`
  },
  {
    tableName: "risk_profiles",
    layerName: "User & Personalization Layer",
    description: "Determines investment risk aversion tier based on questionnaire scorecard.",
    ddl: `CREATE TABLE risk_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    risk_tier VARCHAR(50) NOT NULL, -- 'CONSERVATIVE', 'MODERATE', 'GROWTH', 'AGGRESSIVE'
    score_percentage DECIMAL(5,2) NOT NULL,
    assessment_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'robo_advisor_quiz',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_profile_score CHECK (score_percentage BETWEEN 0.00 AND 100.00)
);`
  },
  {
    tableName: "recommendation_history",
    layerName: "User & Personalization Layer",
    description: "Tracks active recommendations and RAG pipeline reasoning context for absolute auditable explainability.",
    ddl: `CREATE TABLE recommendation_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    risk_profile_id UUID REFERENCES risk_profiles(id) ON DELETE SET NULL,
    recommended_item_id UUID NOT NULL, -- References schemes or portfolios
    item_type VARCHAR(50) NOT NULL,     -- 'SCHEME', 'PORTFOLIO_MODEL'
    recommendation_score DECIMAL(5,2) NOT NULL,
    justification_rag_context TEXT NOT NULL, -- Prompt references and context chunks used
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'gemini_advisor_engine',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_rec_score CHECK (recommendation_score BETWEEN 0.00 AND 100.00)
);`
  },

  // --- AMC INTELLIGENCE ---
  {
    tableName: "amc_directory",
    layerName: "AMC Intelligence Layer",
    description: "Directory of Asset Management Companies (AMCs) regulating various portfolios.",
    ddl: `CREATE TABLE amc_directory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    amc_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    registration_number VARCHAR(100) UNIQUE,
    website VARCHAR(255),
    logo_url VARCHAR(255),
    trust_tier_score DECIMAL(5,2) NOT NULL DEFAULT 80.00,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'amfi_master_loader',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_amc_trust_tier CHECK (trust_tier_score BETWEEN 0.00 AND 100.00)
);`
  },
  {
    tableName: "amc_ratings_history",
    layerName: "AMC Intelligence Layer",
    description: "Logs the history of official credit/trust score adjustments of the AMCs.",
    ddl: `CREATE TABLE amc_ratings_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    amc_id UUID NOT NULL REFERENCES amc_directory(id) ON DELETE CASCADE,
    rating VARCHAR(50) NOT NULL, -- 'AAA', 'AA+', 'AA', 'A' ...
    reason TEXT NOT NULL,
    change_date DATE NOT NULL,
    updated_by VARCHAR(150),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'compliance_audit',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);`
  },
  {
    tableName: "amc_scores",
    layerName: "AMC Intelligence Layer",
    description: "Maintains high-fidelity scores mapping tracking error, transparency, and service quality.",
    ddl: `CREATE TABLE amc_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    amc_id UUID NOT NULL REFERENCES amc_directory(id) ON DELETE CASCADE,
    audit_score DECIMAL(5,2) NOT NULL,
    transparency_score DECIMAL(5,2) NOT NULL,
    tracking_precision_score DECIMAL(5,2) NOT NULL,
    composite_score DECIMAL(5,2) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'intelligence_scoring_cron',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_audit_score CHECK (audit_score BETWEEN 0.00 AND 100.00),
    CONSTRAINT chk_transparency_score CHECK (transparency_score BETWEEN 0.00 AND 100.00),
    CONSTRAINT chk_precision_score CHECK (tracking_precision_score BETWEEN 0.00 AND 100.00),
    CONSTRAINT chk_composite_score CHECK (composite_score BETWEEN 0.00 AND 100.00)
);`
  },
  {
    tableName: "amc_aum_history",
    layerName: "AMC Intelligence Layer",
    description: "Captures historical monthly/quarterly Assets Under Management (AUM) trends.",
    ddl: `CREATE TABLE amc_aum_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    amc_id UUID NOT NULL REFERENCES amc_directory(id) ON DELETE CASCADE,
    reporting_date DATE NOT NULL,
    average_aum_crores DECIMAL(15,2) NOT NULL,
    equity_aum_crores DECIMAL(15,2) NOT NULL,
    debt_aum_crores DECIMAL(15,2) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'cams_rta_feeder',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_avg_aum CHECK (average_aum_crores >= 0.00)
);`
  },

  // --- FUND CATALOG ---
  {
    tableName: "fund_categories",
    layerName: "Fund Catalog Layer",
    description: "Organizes SEBI fund mandates, category definitions, and standard pricing expectations.",
    ddl: `CREATE TABLE fund_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_name VARCHAR(150) NOT NULL UNIQUE,
    asset_class VARCHAR(50) NOT NULL, -- 'EQUITY', 'DEBT', 'HYBRID', 'COMMODITY', 'LIQUID'
    risk_level VARCHAR(50) NOT NULL,   -- 'LOW', 'MODERATELY_LOW', 'MODERATE', 'HIGH', 'VERY_HIGH'
    sebi_mandate_text TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'sebi_mandates',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);`
  },
  {
    tableName: "mutual_fund_schemes",
    layerName: "Fund Catalog Layer",
    description: "Main registry of mutual fund products containing details of expense ratios and ISINs.",
    ddl: `CREATE TABLE mutual_fund_schemes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scheme_code VARCHAR(50) NOT NULL UNIQUE,
    amc_id UUID NOT NULL REFERENCES amc_directory(id) ON DELETE RESTRICT,
    category_id UUID NOT NULL REFERENCES fund_categories(id) ON DELETE RESTRICT,
    scheme_name VARCHAR(255) NOT NULL,
    isin_growth VARCHAR(12) NOT NULL INDEXED_LIKE, -- Checked in trigger/index
    isin_reinvestment VARCHAR(12),
    launch_date DATE,
    exit_load_description TEXT,
    expense_ratio DECIMAL(5,2) NOT NULL DEFAULT 1.00,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'amfi_scheme_feed',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_scheme_growth_isin CHECK (isin_growth ~ '^[A-Z]{2}[A-Z0-9]{9}[0-9]{1}$'),
    CONSTRAINT chk_expense_ratio CHECK (expense_ratio >= 0.00)
);`
  },
  {
    tableName: "fund_manager_history",
    layerName: "Fund Catalog Layer",
    description: "Tracks active and ancestral primary fund managers of each product.",
    ddl: `CREATE TABLE fund_manager_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scheme_id UUID NOT NULL REFERENCES mutual_fund_schemes(id) ON DELETE CASCADE,
    manager_name VARCHAR(150) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE,
    qualification_credentials TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'amc_disclosures',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_manager_dates CHECK (end_date IS NULL OR end_date >= start_date)
);`
  },
  {
    tableName: "benchmark_data",
    layerName: "Fund Catalog Layer",
    description: "Maintains reference values for market benchmarks (e.g. NIFTY 50 TRI, NIFTY 500 TRI).",
    ddl: `CREATE TABLE benchmark_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    benchmark_code VARCHAR(100) NOT NULL UNIQUE,
    benchmark_name VARCHAR(255) NOT NULL,
    current_value DECIMAL(12,2) NOT NULL,
    pricing_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'exchange_data_feed',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_benchmark_val CHECK (current_value >= 0.00)
);`
  },

  // --- MARKET ASSET ---
  {
    tableName: "sectors",
    layerName: "Market Asset Layer",
    description: "Aggregations of macroeconomic industry sectors (e.g., Financial Services, IT).",
    ddl: `CREATE TABLE sectors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sector_name VARCHAR(150) NOT NULL UNIQUE,
    sector_code VARCHAR(100) NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'sebi_industry_classification',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);`
  },
  {
    tableName: "industries",
    layerName: "Market Asset Layer",
    description: "Granular underlying sectors to support precise exposure analytics.",
    ddl: `CREATE TABLE industries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sector_id UUID NOT NULL REFERENCES sectors(id) ON DELETE RESTRICT,
    industry_name VARCHAR(150) NOT NULL UNIQUE,
    industry_code VARCHAR(100) NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'nse_industry_masters',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);`
  },
  {
    tableName: "stocks",
    layerName: "Market Asset Layer",
    description: "The registry of public companies listed on major exchanges (NSE/BSE).",
    ddl: `CREATE TABLE stocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_name VARCHAR(255) NOT NULL,
    symbol VARCHAR(50) NOT NULL UNIQUE,
    isin VARCHAR(12) NOT NULL UNIQUE,
    exchange_ticker VARCHAR(50),
    sector_id UUID NOT NULL REFERENCES sectors(id) ON DELETE RESTRICT,
    industry_id UUID NOT NULL REFERENCES industries(id) ON DELETE RESTRICT,
    mcap_type VARCHAR(50) NOT NULL DEFAULT 'LARGE_CAP', -- 'LARGE_CAP', 'MID_CAP', 'SMALL_CAP'
    market_cap_crores DECIMAL(15,2) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'exchange_master',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_stock_isin CHECK (isin ~ '^[A-Z]{2}[A-Z0-9]{9}[0-9]{1}$'),
    CONSTRAINT chk_market_cap CHECK (market_cap_crores >= 0.00)
);`
  },

  // --- PORTFOLIO & HOLDINGS ---
  {
    tableName: "fund_holdings",
    layerName: "Portfolio & Holdings Layer",
    description: "Detailed underlying equity holdings of each scheme per month.",
    ddl: `CREATE TABLE fund_holdings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scheme_id UUID NOT NULL REFERENCES mutual_fund_schemes(id) ON DELETE CASCADE,
    stock_id UUID NOT NULL REFERENCES stocks(id) ON DELETE RESTRICT,
    holding_date DATE NOT NULL,
    weight_percentage DECIMAL(5,2) NOT NULL,
    quantity BIGINT,
    market_value_crores DECIMAL(12,2),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'rta_cams_holdings',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_weight_range CHECK (weight_percentage BETWEEN 0.00 AND 100.00),
    CONSTRAINT uq_scheme_holding UNIQUE (scheme_id, stock_id, holding_date)
);`
  },
  {
    tableName: "portfolio_snapshots",
    layerName: "Portfolio & Holdings Layer",
    description: "Consolidated user holding snapshots to run Portfolio X-Ray analyses.",
    ddl: `CREATE TABLE portfolio_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    snapshot_date DATE NOT NULL,
    cash_percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    equity_percentage DECIMAL(5,2) NOT NULL DEFAULT 100.00,
    debt_percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    overall_diversification_score DECIMAL(5,2) NOT NULL, -- calculated Herfindahl index score
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'portfolio_engine',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_allocation_sum CHECK (cash_percentage + equity_percentage + debt_percentage <= 100.05)
);`
  },
  {
    tableName: "fund_overlap_cache",
    layerName: "Portfolio & Holdings Layer",
    description: "Pre-computed overlap levels between mutual fund pairs to guarantee ultra-fast response times.",
    ddl: `CREATE TABLE fund_overlap_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scheme_id_1 UUID NOT NULL REFERENCES mutual_fund_schemes(id) ON DELETE CASCADE,
    scheme_id_2 UUID NOT NULL REFERENCES mutual_fund_schemes(id) ON DELETE CASCADE,
    overlap_percentage DECIMAL(5,2) NOT NULL,
    overlap_details_json JSONB NOT NULL, -- Mapped security contributions
    checked_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'overlap_analyzer_cron',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_scheme_overlap_pair UNIQUE (scheme_id_1, scheme_id_2),
    CONSTRAINT chk_overlap_bounds CHECK (overlap_percentage BETWEEN 0.00 AND 100.00)
);`
  },
  {
    tableName: "overlap_analysis",
    layerName: "Portfolio & Holdings Layer",
    description: "Detailed track record logs of portfolio overlap run queries per user.",
    ddl: `CREATE TABLE overlap_analysis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    scheme_id_1 UUID NOT NULL REFERENCES mutual_fund_schemes(id) ON DELETE CASCADE,
    scheme_id_2 UUID NOT NULL REFERENCES mutual_fund_schemes(id) ON DELETE CASCADE,
    calculated_overlap DECIMAL(5,2) NOT NULL,
    analysis_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'user_session_analyzer',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);`
  },

  // --- PERFORMANCE & ANALYTICS (nav_history partitioned!) ---
  {
    tableName: "nav_history",
    layerName: "Performance & Analytics Layer",
    description: "Millions of daily NAV records. Partitioned using dynamic monthly/yearly ranges.",
    ddl: `-- =========================================================================
-- TIME-SERIES OPTIMIZATION: PARTITIONING "nav_history"
-- Partitioned by RANGE on nav_date to preserve lightning-fast fetches
-- =========================================================================

CREATE TABLE nav_history (
    id UUID NOT NULL DEFAULT gen_random_uuid(),
    scheme_id UUID NOT NULL REFERENCES mutual_fund_schemes(id) ON DELETE CASCADE,
    nav_date DATE NOT NULL,
    nav_value DECIMAL(12,4) NOT NULL,
    split_adjusted_nav DECIMAL(12,4) NOT NULL,
    ingestion_source VARCHAR(100) NOT NULL DEFAULT 'AMFI_DAILY_TXT',
    checksum VARCHAR(64) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'amfi_feed_processor',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id, nav_date), -- Primary key must include partition column in PG
    CONSTRAINT chk_nav_strict CHECK (nav_value > 0.0000)
) PARTITION BY RANGE (nav_date);`
  },
  {
    tableName: "historical_returns",
    layerName: "Performance & Analytics Layer",
    description: "Consolidated scheme performance calculations across standard horizons (1y, 3y, 5y, cagr).",
    ddl: `CREATE TABLE historical_returns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scheme_id UUID NOT NULL REFERENCES mutual_fund_schemes(id) ON DELETE CASCADE,
    cagr_1y DECIMAL(5,2),
    cagr_3y DECIMAL(5,2),
    cagr_5y DECIMAL(5,2),
    cagr_10y DECIMAL(5,2),
    rolling_3y_max_drawdown DECIMAL(5,2),
    returns_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'analytics_historical_returns_cron',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);`
  },
  {
    tableName: "risk_metrics",
    layerName: "Performance & Analytics Layer",
    description: "Calculated volatility and risk-adjusted return ratios (Sharpe, Beta, Alpha, deviation).",
    ddl: `CREATE TABLE risk_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scheme_id UUID NOT NULL REFERENCES mutual_fund_schemes(id) ON DELETE CASCADE,
    sharpe_ratio DECIMAL(5,2) NOT NULL,
    beta DECIMAL(5,2) NOT NULL,
    standard_deviation DECIMAL(5,2) NOT NULL,
    alpha DECIMAL(5,2) NOT NULL,
    r_squared DECIMAL(5,2) NOT NULL,
    metrics_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'analytics_variance_engine',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);`
  },

  // --- GOAL & PLANNING ---
  {
    tableName: "goal_plans",
    layerName: "Goal & Planning Layer",
    description: "Facilitates structured target allocations for child/education, housing, or retirement.",
    ddl: `CREATE TABLE goal_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    goal_name VARCHAR(150) NOT NULL,
    target_amount DECIMAL(15,2) NOT NULL,
    current_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    tenure_months INT NOT NULL,
    priority VARCHAR(50) NOT NULL DEFAULT 'MEDIUM', -- 'HIGH', 'MEDIUM', 'LOW'
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',    -- 'ACTIVE', 'COMPLETED', 'PAUSED'
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'goal_allocator',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_goal_target CHECK (target_amount > 0.00),
    CONSTRAINT chk_goal_accumulated CHECK (current_amount >= 0.00)
);`
  },
  {
    tableName: "tax_events",
    layerName: "Goal & Planning Layer",
    description: "Logs asset redemptions, computing holding periods and resulting long-term or short-term tax liabilities (LTCG/STCG).",
    ddl: `CREATE TABLE tax_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    transaction_date DATE NOT NULL,
    financial_year VARCHAR(10) NOT NULL, -- e.g. '2026-2027'
    asset_type VARCHAR(50) NOT NULL,     -- 'EQUITY_ORIENTED', 'DEBT_ORIENTED'
    holding_period_days INT NOT NULL,
    gain_type VARCHAR(20) NOT NULL,      -- 'STCG', 'LTCG'
    gain_amount DECIMAL(15,2) NOT NULL,
    tax_liability DECIMAL(15,2) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'tax_calculator_ledger',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_holding_days CHECK (holding_period_days >= 0)
);`
  },

  // --- NEWS & MARKET INTELLIGENCE ---
  {
    tableName: "market_news",
    layerName: "News & Market Intelligence Layer",
    description: "Market news updates, tracking core company entities, and computing basic sentiment scores.",
    ddl: `CREATE TABLE market_news (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    news_content TEXT NOT NULL,
    news_source VARCHAR(150) NOT NULL,
    published_timestamp TIMESTAMPTZ NOT NULL,
    sentiment_score DECIMAL(3,2) NOT NULL DEFAULT 0.00, -- From -1.00 to +1.00
    entities_mentioned JSONB,                             -- Co-referenced stock symbols
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'news_crawler_rss',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_sentiment CHECK (sentiment_score BETWEEN -1.00 AND 100.00)
);`
  },
  {
    tableName: "sebi_updates",
    layerName: "News & Market Intelligence Layer",
    description: "Crawls SEBI regulatory announcements, calculating compliance impact thresholds and deadlines.",
    ddl: `CREATE TABLE sebi_updates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    circular_number VARCHAR(150) NOT NULL UNIQUE,
    title TEXT NOT NULL,
    circular_url VARCHAR(255),
    document_hash VARCHAR(64),
    publish_date DATE NOT NULL,
    impact_level VARCHAR(50) NOT NULL DEFAULT 'MEDIUM', -- 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'
    compliance_deadline DATE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'sebi_scraped_announcements',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);`
  },
  {
    tableName: "ipo_tracker",
    layerName: "News & Market Intelligence Layer",
    description: "Monitors primary listings on NSE/BSE, recording Grey Market Premiums and subscriptions.",
    ddl: `CREATE TABLE ipo_tracker (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_name VARCHAR(255) NOT NULL,
    symbol VARCHAR(50) NOT NULL UNIQUE,
    issue_size_crores DECIMAL(12,2) NOT NULL,
    price_band_min DECIMAL(10,2) NOT NULL,
    price_band_max DECIMAL(10,2) NOT NULL,
    open_date DATE NOT NULL,
    close_date DATE NOT NULL,
    listing_date DATE,
    subscription_times DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    gmp_approx DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(50) NOT NULL DEFAULT 'UPCOMING', -- 'UPCOMING', 'ACTIVE', 'CLOSED', 'LISTED'
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'exchange_ipo_notices',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_price_band_gap CHECK (price_band_max >= price_band_min),
    CONSTRAINT chk_ipo_issue CHECK (issue_size_crores > 0.00)
);`
  },
  {
    tableName: "nfo_tracker",
    layerName: "News & Market Intelligence Layer",
    description: "Monitors upcoming mutual fund additions (NFOs) offered by diverse AMCs.",
    ddl: `CREATE TABLE nfo_tracker (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    amc_id UUID NOT NULL REFERENCES amc_directory(id) ON DELETE CASCADE,
    scheme_name VARCHAR(255) NOT NULL,
    category_id UUID NOT NULL REFERENCES fund_categories(id) ON DELETE RESTRICT,
    open_date DATE NOT NULL,
    close_date DATE NOT NULL,
    min_subscription_amount DECIMAL(12,2) NOT NULL DEFAULT 5000.00,
    status VARCHAR(50) NOT NULL DEFAULT 'CLOSED', -- 'LAUNCHING', 'OPEN', 'CLOSED'
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_system VARCHAR(100) NOT NULL DEFAULT 'amfi_nfo_calendar',
    ingestion_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_nfo_dates CHECK (close_date >= open_date),
    CONSTRAINT chk_nfo_min_sub CHECK (min_subscription_amount >= 0.00)
);`
  }
];

export const PARTITIONING_DDL = `-- =========================================================================
-- TIME-SERIES PARTITIONS MANAGEMENT SCRIPT (PostgreSQL 16)
-- Generates partition ranges dynamically to resolve 12-month trailing datasets
-- =========================================================================

-- Sample Pre-Built Monthly Partition Schemas (2026 Grid)
CREATE TABLE nav_history_2026_01 PARTITION OF nav_history
    FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');

CREATE TABLE nav_history_2026_02 PARTITION OF nav_history
    FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');

CREATE TABLE nav_history_2026_03 PARTITION OF nav_history
    FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');

CREATE TABLE nav_history_2026_04 PARTITION OF nav_history
    FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');

CREATE TABLE nav_history_2026_05 PARTITION OF nav_history
    FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');

CREATE TABLE nav_history_2026_06 PARTITION OF nav_history
    FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');

-- Fallback default partition to arrest out-of-bound historical dates safely
CREATE TABLE nav_history_default PARTITION OF nav_history DEFAULT;

-- =========================================================================
-- PL/pgSQL DYNAMIC PARTITION INITIALIZER AUTOMATION
-- Can be called from pg_cron to automatically generate parameters
-- =========================================================================

CREATE OR REPLACE FUNCTION create_nav_history_partition(target_date DATE)
RETURNS VOID AS $$
DECLARE
    partition_start_str VARCHAR(10);
    partition_end_str VARCHAR(10);
    partition_name VARCHAR(100);
    start_of_month DATE;
    end_of_month DATE;
BEGIN
    start_of_month := date_trunc('month', target_date)::DATE;
    end_of_month := (start_of_month + INTERVAL '1 month')::DATE;
    
    partition_name := 'nav_history_' || to_char(start_of_month, 'YYYY_MM');
    partition_start_str := to_char(start_of_month, 'YYYY-MM-DD');
    partition_end_str := to_char(end_of_month, 'YYYY-MM-DD');

    -- Build the partition query dynamically
    IF NOT EXISTS (
        SELECT 1 
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relname = partition_name AND n.nspname = 'public'
    ) THEN
        EXECUTE format(
            'CREATE TABLE %I PARTITION OF nav_history FOR VALUES FROM (%L) TO (%L);',
            partition_name, partition_start_str, partition_end_str
        );
        RAISE NOTICE 'Partition % successfully created.', partition_name;
    ELSE
        RAISE NOTICE 'Partition % already exists.', partition_name;
    END IF;
END;
$$ LANGUAGE plpgsql;
`;

export const INDEXES_DDL = `-- =========================================================================
-- DATABASE PERFORMANCE INDEX STRUCTURES
-- Target Indexes: Composite B-Tree, GIN, Trigram Search
-- =========================================================================

-- 1. COMPOSITE B-TREE INDEXES
-- Designed for ultra-fast range queries and sorting
CREATE INDEX idx_nav_scheme_date ON nav_history (scheme_id, nav_date DESC);
CREATE INDEX idx_amc_directory_cat ON mutual_fund_schemes (amc_id, category_id);
CREATE INDEX idx_users_created_at ON users (id, created_at DESC);
CREATE INDEX idx_fund_holdings_date ON fund_holdings (scheme_id, holding_date DESC);
CREATE INDEX idx_sebi_updates_publish ON sebi_updates (publish_date DESC);

-- 2. GIN INDEXES (Generalized Inverted Indexes)
-- Optimized for text elements lists, news, RAG content, and JSONB lookups
CREATE INDEX idx_market_news_content_gin ON market_news USING gin (to_tsvector('english', news_content));
CREATE INDEX idx_market_news_title_gin ON market_news USING gin (to_tsvector('english', title));
CREATE INDEX idx_sebi_updates_context_gin ON sebi_updates USING gin (to_tsvector('english', title));
CREATE INDEX idx_market_news_entities_jsonb ON market_news USING gin (entities_mentioned);
CREATE INDEX idx_alerts_criteria_jsonb ON alerts USING gin (trigger_criteria);

-- 3. TRIGRAM FUZZY SEARCH INDEXES
-- Employs pg_trgm extension to allow high-throughput partial text matchups
CREATE INDEX idx_amc_name_trgm ON amc_directory USING gist (name gist_trgm_ops);
CREATE INDEX idx_scheme_name_trgm ON mutual_fund_schemes USING gist (scheme_name gist_trgm_ops);
CREATE INDEX idx_manager_history_trgm ON fund_manager_history USING gist (manager_name gist_trgm_ops);
`;

export const MATERIALIZED_VIEWS_DDL = `-- =========================================================================
-- ANALYTICS MATERIALIZED VIEWS
-- Aggregated cached datasets updated via background workers
-- =========================================================================

-- 1. Top Performing Funds (Based on historical 3-year return horizons)
CREATE MATERIALIZED VIEW mv_top_performing_funds AS
SELECT 
    s.id AS scheme_id,
    s.scheme_name,
    c.category_name,
    a.name AS amc_name,
    r.cagr_3y,
    r.cagr_5y,
    m.sharpe_ratio,
    m.beta,
    RANK() OVER (PARTITION BY s.category_id ORDER BY r.cagr_3y DESC NULLS LAST) as category_rank
FROM mutual_fund_schemes s
JOIN fund_categories c ON s.category_id = c.id
JOIN amc_directory a ON s.amc_id = a.id
LEFT JOIN historical_returns r ON r.scheme_id = s.id
LEFT JOIN risk_metrics m ON m.scheme_id = s.id
WHERE s.is_active = TRUE
WITH NO DATA;

-- 2. AMC Rankings (By accumulated AUM weight profiles)
CREATE MATERIALIZED VIEW mv_amc_rankings AS
SELECT 
    a.id AS amc_id,
    a.name AS amc_name,
    a.trust_tier_score,
    aum.reporting_date,
    aum.average_aum_crores,
    dense_rank() OVER (ORDER BY aum.average_aum_crores DESC) as national_rank
FROM amc_directory a
JOIN (
    SELECT DISTINCT ON (amc_id) amc_id, reporting_date, average_aum_crores
    FROM amc_aum_history
    ORDER BY amc_id, reporting_date DESC
) aum ON a.id = aum.amc_id
WHERE a.is_active = TRUE
WITH NO DATA;

-- 3. Category Rankings
CREATE MATERIALIZED VIEW mv_category_rankings AS
SELECT 
    c.id AS category_id,
    c.category_name,
    c.asset_class,
    COUNT(s.id) AS total_schemes_registered,
    AVG(r.cagr_3y) as average_category_3y_cagr,
    AVG(s.expense_ratio) as average_expense_ratio
FROM fund_categories c
LEFT JOIN mutual_fund_schemes s ON s.category_id = c.id
LEFT JOIN historical_returns r ON r.scheme_id = s.id
WHERE c.is_active = TRUE
GROUP BY c.id, c.category_name, c.asset_class
WITH NO DATA;

-- 4. Risk Adjusted Returns Rankings
CREATE MATERIALIZED VIEW mv_risk_adjusted_returns_rankings AS
SELECT 
    s.id AS scheme_id,
    s.scheme_name,
    m.sharpe_ratio,
    m.beta,
    m.standard_deviation,
    m.alpha,
    RANK() OVER (ORDER BY m.sharpe_ratio DESC NULLS LAST) as national_sharpe_rank
FROM mutual_fund_schemes s
JOIN risk_metrics m ON m.scheme_id = s.id
WHERE s.is_active = TRUE
WITH NO DATA;

-- 5. Portfolio Overlap Summaries
-- Consolidated overlap level summary grids
CREATE MATERIALIZED VIEW mv_portfolio_overlap_summaries AS
SELECT 
    s1.id AS scheme_id_1,
    s1.scheme_name AS scheme_1_name,
    s2.id AS scheme_id_2,
    s2.scheme_name AS scheme_2_name,
    c.overlap_percentage,
    c.checked_date
FROM fund_overlap_cache c
JOIN mutual_fund_schemes s1 ON c.scheme_id_1 = s1.id
JOIN mutual_fund_schemes s2 ON c.scheme_id_2 = s2.id
WITH NO DATA;

-- 6. AMC Intelligence Trust Ratings
CREATE MATERIALIZED VIEW mv_amc_intelligence_rankings AS
SELECT 
    a.id AS amc_id,
    a.name AS amc_name,
    a.trust_tier_score,
    s.audit_score,
    s.transparency_score,
    s.composite_score,
    RANK() OVER (ORDER BY s.composite_score DESC) as integrity_rank
FROM amc_directory a
LEFT JOIN amc_scores s ON s.amc_id = a.id
WHERE a.is_active = TRUE
WITH NO DATA;

-- 7. Most Viewed / Watched Schemes (Computed via watchlists concentration)
CREATE MATERIALIZED VIEW mv_most_viewed_funds AS
SELECT 
    s.id AS scheme_id,
    s.scheme_name,
    c.category_name,
    COUNT(a.id) AS alert_trigger_count,
    RANK() OVER (ORDER BY COUNT(a.id) DESC) as demand_rank
FROM mutual_fund_schemes s
JOIN fund_categories c ON s.category_id = c.id
LEFT JOIN alerts a ON (a.trigger_criteria->>'scheme_id') = s.id::text
GROUP BY s.id, s.scheme_name, c.category_name
WITH NO DATA;

-- =========================================================================
-- MATERIALIZED VIEWS REFRESH STRATEGIES
-- Concurrent refresh prevents locking reads
-- =========================================================================

-- Required: Unique indexes on materialized views to execute CONCURRENT refreshes
CREATE UNIQUE INDEX idx_mv_top_performing_funds_pk ON mv_top_performing_funds (scheme_id);
CREATE UNIQUE INDEX idx_mv_amc_rankings_pk ON mv_amc_rankings (amc_id);
CREATE UNIQUE INDEX idx_mv_category_rankings_pk ON mv_category_rankings (category_id);
CREATE UNIQUE INDEX idx_mv_risk_adjusted_returns_pk ON mv_risk_adjusted_returns_rankings (scheme_id);
CREATE UNIQUE INDEX idx_mv_portfolio_overlap_pk ON mv_portfolio_overlap_summaries (scheme_id_1, scheme_id_2);
CREATE UNIQUE INDEX idx_mv_amc_intelligence_pk ON mv_amc_intelligence_rankings (amc_id);
CREATE UNIQUE INDEX idx_mv_most_viewed_pk ON mv_most_viewed_funds (scheme_id);

-- PL/pgSQL function to run view schedules
CREATE OR REPLACE FUNCTION refresh_all_analytics_views()
RETURNS TRIGGER AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_top_performing_funds;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_amc_rankings;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_category_rankings;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_risk_adjusted_returns_rankings;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_portfolio_overlap_summaries;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_amc_intelligence_rankings;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_most_viewed_funds;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;
`;

export const DDL_QUERIES = [
  {
    name: "Portfolio X-Ray Consolidation",
    purpose: "Aggregates underlying sector, stock weight, and market-cap exposure rules for a user's entire holdings profile.",
    sql: `-- =========================================================================
-- PORTFOLIO X-RAY ANALYTICAL CONSOLIDER
-- Calculates detailed exposures based on a specific User Portfolio snapshot
-- =========================================================================

WITH user_holdings AS (
    -- Gathers the assets in active portfolios and estimates actual underlying shares
    -- For demonstration, aggregates a structured set of multi-scheme allocations
    SELECT 
        fh.stock_id,
        fh.weight_percentage * 0.50 as user_weight_contribution -- assuming 50% fund A allocation
    FROM fund_holdings fh
    WHERE fh.scheme_id = 'c3b313ef-f773-4537-8890-ffb861deabcd'
    UNION ALL
    SELECT 
        fh.stock_id,
        fh.weight_percentage * 0.50 as user_weight_contribution -- assuming 50% fund B allocation
    FROM fund_holdings fh
    WHERE fh.scheme_id = 'e7a111a0-cd92-4f32-8df2-ffc885de1123'
),
consolidated_user_holdings AS (
    -- Consolidates duplicate holdings crossing underlying folders
    SELECT 
        stock_id,
        SUM(user_weight_contribution) as total_weight
    FROM user_holdings
    GROUP BY stock_id
)
SELECT 
    st.company_name,
    st.symbol,
    st.mcap_type,
    sec.sector_name,
    ind.industry_name,
    ROUND(co.total_weight, 2) as aggregated_weight_percentage
FROM consolidated_user_holdings co
JOIN stocks st ON co.stock_id = st.id
JOIN sectors sec ON st.sector_id = sec.id
JOIN industries ind ON st.industry_id = ind.id
ORDER BY aggregated_weight_percentage DESC;`
  },
  {
    name: "Sector Exposure Analysis",
    purpose: "Computes concentrated macroeconomic sector risk values to flag sector-group exposure issues.",
    sql: `-- Computes direct sector exposures for visual risk warnings
SELECT 
    sec.sector_name,
    ROUND(SUM(fh.weight_percentage), 2) as sector_exposure_percentage
FROM fund_holdings fh
JOIN stocks st ON fh.stock_id = st.id
JOIN sectors sec ON st.sector_id = sec.id
WHERE fh.scheme_id = 'c3b313ef-f773-4537-8890-ffb861deabcd'
GROUP BY sec.sector_name
ORDER BY sector_exposure_percentage DESC;`
  },
  {
    name: "Stock Diversification Score (HHI)",
    purpose: "Calculates Herfindahl-Hirschman Index (HHI) representing core portfolio asset concentration risk levels.",
    sql: `-- =========================================================================
-- HERFINDAHL-HIRSCHMAN INDEX (HHI) FOR DIVERSIFICATION
-- HHI < 1000: High Diversification | HHI > 2500: Severe concentration issues
-- =========================================================================

SELECT 
    scheme_id,
    ROUND(SUM(POWER(weight_percentage, 2)), 2) as HHI_score,
    CASE 
        WHEN SUM(POWER(weight_percentage, 2)) < 1500 THEN 'WELL_DIVERSIFIED'
        WHEN SUM(POWER(weight_percentage, 2)) BETWEEN 1500 AND 2500 THEN 'MODERATE_CONCENTRATION'
        ELSE 'HIGH_CONCENTRATION_ALERT'
    END as diversification_assessment
FROM fund_holdings
WHERE holding_date = '2026-05-31'
GROUP BY scheme_id;`
  },
  {
    name: "Cross-Fund Portfolio Overlap",
    purpose: "Runs direct query comparisons mapping common holdings to determine double-exposure levels.",
    sql: `-- =========================================================================
-- MUTUAL FUND PORTFOLIO OVERLAP CALCULATION
-- Compares two schemes, summarizing overlapping weight percentages
-- =========================================================================

SELECT 
    s1.company_name,
    s1.security_isin,
    fh1.weight_percentage AS weight_in_fund_1,
    fh2.weight_percentage AS weight_in_fund_2,
    LEAST(fh1.weight_percentage, fh2.weight_percentage) AS overlap_contribution
FROM fund_holdings fh1
JOIN fund_holdings fh2 ON fh1.stock_id = fh2.stock_id AND fh1.holding_date = fh2.holding_date
JOIN stocks s1 ON fh1.stock_id = s1.id
WHERE fh1.scheme_id = 'c3b313ef-f773-4537-8890-ffb861deabcd'
  AND fh2.scheme_id = 'e7a111a0-cd92-4f32-8df2-ffc885de1123'
  AND fh1.holding_date = '2026-05-31'
ORDER BY overlap_contribution DESC;`
  },
  {
    name: "GEMINI RAG AI Advisor Context Query",
    purpose: "Gathers risk metrics, recent sebi rules, current tax liabilities, and security lists for dynamic execution context.",
    sql: `-- =========================================================================
-- COHESIVE CONTEXT LOADER FOR GEMINI RAG INGESTION
-- Consolidates users data, risk metrics, and relevant regulatory bulletins
-- =========================================================================

WITH user_fundamentals AS (
    SELECT 
        u.id as user_id,
        u.email,
        p.tax_status,
        rp.risk_tier,
        rp.score_percentage as risk_quiz_score
    FROM users u
    JOIN user_profiles p ON p.user_id = u.id
    LEFT JOIN risk_profiles rp ON rp.user_id = u.id
    WHERE u.id = 'a12a32bc-90a9-4b82-90ab-ffc58129abcd'
),
recent_matching_news AS (
    SELECT 
        jsonb_agg(json_build_object('title', mn.title, 'sentiment', mn.sentiment_score)) as news_aggregated
    FROM market_news mn
    WHERE mn.published_timestamp >= NOW() - INTERVAL '14 days'
),
regulatory_hazards AS (
    SELECT 
        jsonb_agg(json_build_object('circular', sb.circular_number, 'title', sb.title, 'deadline', sb.compliance_deadline)) as rules_alerts
    FROM sebi_updates sb
    WHERE sb.impact_level IN ('CRITICAL', 'HIGH')
)
SELECT 
    uf.*,
    rm.sharpe_ratio as active_portfolio_sharpe,
    rm.beta as active_portfolio_beta,
    n.news_aggregated,
    h.rules_alerts
FROM user_fundamentals uf
CROSS JOIN recent_matching_news n
CROSS JOIN regulatory_hazards h
-- JOIN logic linking active portfolio risks
LEFT JOIN risk_metrics rm ON rm.scheme_id = 'c3b313ef-f773-4537-8890-ffb861deabcd';`
  }
];

export const STRATEGIES_CONTENT = {
  backup: {
    title: "PostgreSQL 16 backup & Disaster Recovery (DR) Strategy",
    points: [
      {
        heading: "Recovery Point Objective (RPO) & Recovery Time Objective (RTO)",
        text: "Targeting RPO < 5 minutes (via continuous archiving) and RTO < 30 minutes for core systems."
      },
      {
        heading: "Physical backups (pg_basebackup)",
        text: "Perform daily physical snapshots of the PG cluster into encrypted AWS S3/GCS buckets with 30-day retention lifecycles."
      },
      {
        heading: "Continuous Archiving & WAL Streaming (RAG & Point-in-Time Recovery)",
        text: "Enable 'archive_mode = on' paired with pg_backrest to forward Write-Ahead Logs (WAL) continuously to deep archival pools. This grants Point-in-Time Recovery (PITR) to restore historical schemas down to the millisecond."
      },
      {
        heading: "Multi-Region Replication topology",
        text: "Operate a multi-AZ hot primary node, streaming transactions asynchronously to a read-only secondary replica located in a secondary geographic continent."
      }
    ]
  },
  retention: {
    title: "Historical Financial Data Retention & Archival Policy",
    points: [
      {
        heading: "Daily NAV retention guidelines",
        text: "Keep daily NAV records on high-speed NVMe block storage for 24 months. Automatically compress older entries beyond 24 months to cold tiered partitions."
      },
      {
        heading: "Monthly Consolidated RTA Holdings sheets",
        text: "Establish mandatory 7-year archives for underlying AMC holdings. Enable PG table partitions partitioning to archive historical files into CSV gzip snapshots on block arrays."
      },
      {
        heading: "Rule-Based regulatory logs validation",
        text: "Keep SEBI circular documents, compiler triggers, and audit logs permanently (infinite retention) on Read-Once Write-Many (WORM) storage for audit compliance profiles."
      }
    ]
  },
  migration: {
    title: "Zero-Downtime Blue-Green Schema Migration Strategy",
    points: [
      {
        heading: "Phase 1: Multi-Step backward compatible alterations",
        text: "Never execute heavy destructive actions like ALTER TABLE DROP COLUMN directly. Deploy additions first. Column replacements are done dynamically with nullability safety."
      },
      {
        heading: "Phase 2: Database triggers syncing state changes",
        text: "Create intermediate PL/pgSQL database triggers to synchronize incremental user updates from deprecated columns to newly provisioned schemas."
      },
      {
        heading: "Phase 3: Connection multiplexing & Blue-Green cutover",
        text: "Leverage PGBouncer session connection pools or ingress proxies to switch client routes from 'Blue container' to 'Green container' at 0.00 milliseconds cost."
      }
    ]
  },
  tuning: {
    title: "PG16 Bare-Metal Instance Tuning Configurations",
    configs: [
      { param: "shared_buffers", recommended: "25% to 40% of Total RAM (e.g. 16GB for a 64GB cluster)", reason: "Aggressive mutual caching of daily NAV ranges and indexes." },
      { param: "work_mem", recommended: "64MB per session", reason: "Prevents disk-spills during complex, nested analytical overlap ranking math." },
      { param: "maintenance_work_mem", recommended: "2GB", reason: "Speeds up index operations, partitions creations, and vacuum phases." },
      { param: "effective_cache_size", recommended: "75% of Total system RAM", reason: "Provides optimizer engine with accurate capacity limits of system file system cache." },
      { param: "wal_buffers", recommended: "16MB (automatic sizing default)", reason: "Ensures transaction buffers are adequate during multi-million NAV aggregations." }
    ]
  }
};
