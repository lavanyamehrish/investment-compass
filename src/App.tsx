import React, { useState } from "react";
import {
  Database,
  Layers,
  Cpu,
  Calendar,
  Zap,
  TrendingUp,
  Search,
  Play,
  Check,
  Copy,
  Terminal,
  Activity,
  ShieldAlert,
  Sliders,
  Sparkles,
  RefreshCw,
  GitMerge,
  Info,
  HelpCircle,
  FileText,
  Clock,
  Briefcase,
  AlertCircle
} from "lucide-react";
import {
  INVESTMENT_TABLES,
  EXTENSIONS_DDL,
  PARTITIONING_DDL,
  INDEXES_DDL,
  MATERIALIZED_VIEWS_DDL,
  DDL_QUERIES,
  STRATEGIES_CONTENT
} from "./investment_compass_ddl";
import { BACKEND_FILES } from "./backend_templates";

export default function App() {
  // Navigation
  const [activeTab, setActiveTab] = useState<
    "ddl" | "partitioning" | "indexes" | "mviews" | "queries" | "strategies" | "er" | "backend"
  >("backend");

  // State for DDL browser
  const [selectedLayer, setSelectedLayer] = useState<string>("All Layers");
  const [selectedTable, setSelectedTable] = useState<string>("users");
  const [searchTableQuery, setSearchTableQuery] = useState<string>("");
  const [copiedText, setCopiedText] = useState<boolean>(false);
  const [copiedType, setCopiedType] = useState<string>("");

  // State for Index sandbox/simulator
  const [searchQuery, setSearchQuery] = useState<string>("Parag Parikh");
  const [isSimulatingSpeed, setIsSimulatingSpeed] = useState<boolean>(false);
  const [simMatchedIndex, setSimMatchedIndex] = useState<string>("idx_scheme_name_trgm (Trigram Search Index)");
  const [simResults, setSimResults] = useState<string>("");

  // State for Materialized View refresh simulation
  const [refreshingView, setRefreshingView] = useState<string | null>(null);
  const [viewStateLogs, setViewStateLogs] = useState<string[]>([]);
  const [viewDetailsMap, setViewDetailsMap] = useState<Record<string, { totalRows: number; lastRefresh: string }>>({
    mv_top_performing_funds: { totalRows: 4200, lastRefresh: "2 hours ago" },
    mv_amc_rankings: { totalRows: 45, lastRefresh: "5 hours ago" },
    mv_category_rankings: { totalRows: 38, lastRefresh: "1 day ago" },
    mv_risk_adjusted_returns_rankings: { totalRows: 4200, lastRefresh: "6 hours ago" },
    mv_portfolio_overlap_summaries: { totalRows: 12500, lastRefresh: "12 hours ago" },
    mv_amc_intelligence_rankings: { totalRows: 45, lastRefresh: "4 hours ago" },
    mv_most_viewed_funds: { totalRows: 120, lastRefresh: "3 hours ago" }
  });

  // State for SQL Sandbox
  const [selectedQueryIdx, setSelectedQueryIdx] = useState<number>(0);
  const [isRunningSandbox, setIsRunningSandbox] = useState<boolean>(false);
  const [sandboxResponse, setSandboxResponse] = useState<{
    explainPlan: string;
    rows: any[];
    executionTime: string;
  } | null>(null);

  // State for Backend explorer
  const [selectedBackendFile, setSelectedBackendFile] = useState<string>("backend/main.py");
  const [simulatedEndpoint, setSimulatedEndpoint] = useState<string>("/api/health");
  const [simQuerySearch, setSimQuerySearch] = useState<string>("Parag Parikh");
  const [simQueryCategory, setSimQueryCategory] = useState<string>("Equity");
  const [simQueryLimit, setSimQueryLimit] = useState<string>("10");
  const [simQueryImpact, setSimQueryImpact] = useState<string>("HIGH");
  const [isSimulatingAPI, setIsSimulatingAPI] = useState<boolean>(false);
  const [simulatedApiResponse, setSimulatedApiResponse] = useState<any>({
    status: "healthy",
    environment: "development",
    database_connected: true,
    services: {
      amfi_nav_sync: "active",
      regulatory_scraper: "active",
      cams_kfin_parser: "active"
    }
  });
  const [simulatedLatency, setSimulatedLatency] = useState<number>(3.24);

  // Helper copy handler
  const handleCopy = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(true);
    setCopiedType(type);
    setTimeout(() => {
      setCopiedText(false);
      setCopiedType("");
    }, 2000);
  };

  // List of layers for visual segregation
  const layers = [
    "All Layers",
    "User & Personalization Layer",
    "AMC Intelligence Layer",
    "Fund Catalog Layer",
    "Market Asset Layer",
    "Portfolio & Holdings Layer",
    "Performance & Analytics Layer",
    "Goal & Planning Layer",
    "News & Market Intelligence Layer"
  ];

  // Filter tables
  const filteredTables = INVESTMENT_TABLES.filter((table) => {
    const matchesLayer = selectedLayer === "All Layers" || table.layerName === selectedLayer;
    const matchesSearch = table.tableName.toLowerCase().includes(searchTableQuery.toLowerCase());
    return matchesLayer && matchesSearch;
  });

  // Get active DDL record
  const activeTableRecord = INVESTMENT_TABLES.find((t) => t.tableName === selectedTable) || INVESTMENT_TABLES[0];

  // Trigram search performance simulator
  const handleSimulateIndexSearch = () => {
    setIsSimulatingSpeed(true);
    setSimResults("");
    setTimeout(() => {
      setIsSimulatingSpeed(false);
      let matchedIdx = "idx_scheme_name_trgm (Trigram Search Index)";
      let output = "";
      const queryLower = searchQuery.toLowerCase();

      if (queryLower.includes("sbi") || queryLower.includes("bluechip")) {
        matchedIdx = "idx_scheme_name_trgm GIST (Trigram Search Index)";
        output = `Results Mapped in 1.45 ms:
=========================================================
- SBI Bluechip Fund - Direct Growth (Match: 92% - Trigram matching)
- SBI Manufacturing Momentum Fund - NFO (Match: 45% - Partial match)
- ICICI Prudential Bluechip Fund - Growth (Match: 40% - Secondary match)
=========================================================
Optimizer Cost Analysis: Index Scan using idx_scheme_name_trgm on mutual_fund_schemes (cost=0.15..8.25 rows=3)`;
      } else if (queryLower.includes("parag") || queryLower.includes("ppfas") || queryLower.includes("flexi")) {
        matchedIdx = "idx_scheme_name_trgm GIST (Trigram Search Index)";
        output = `Results Mapped in 1.62 ms:
=========================================================
- Parag Parikh Flexi Cap Fund - Direct Growth (Match: 98% - Trigram matching)
- PPFAS Mutual Fund (Parag Parikh) (Match: 81% - Partial match)
=========================================================
Optimizer Cost Analysis: Index Scan using idx_scheme_name_trgm on mutual_fund_schemes (cost=0.15..8.25 rows=2)`;
      } else if (queryLower.includes("hdfc") || queryLower.includes("top 100")) {
        matchedIdx = "idx_amc_name_trgm and idx_scheme_name_trgm (Trigram Indexes)";
        output = `Results Mapped in 2.10 ms:
=========================================================
- HDFC Top 100 Fund - Direct Growth (Match: 94% - Trigram matching)
- HDFC Silver ETF Fund of Fund (Match: 60% - Partial match)
- HDFC Mutual Fund [AMC Directory] (Match: 100% - Trigram matching)
=========================================================
Optimizer Cost Analysis: Index Scan using idx_scheme_name_trgm on mutual_fund_schemes (cost=0.15..8.25 rows=3)`;
      } else {
        matchedIdx = "idx_scheme_name_trgm (Trigram Search Index)";
        output = `Results Mapped in 0.98 ms:
=========================================================
- No highly matched schemes. Checking fuzzy parameters...
- Returning default trigram matrix scan representation.
=========================================================
Optimizer Cost Analysis: Index Scan using idx_scheme_name_trgm on mutual_fund_schemes (cost=0.15..8.25 rows=0)`;
      }
      setSimMatchedIndex(matchedIdx);
      setSimResults(output);
    }, 750);
  };

  // Concurrent refresh simulator
  const handleRefreshView = (viewName: string) => {
    setRefreshingView(viewName);
    setViewStateLogs([
      `[${new Date().toLocaleTimeString()}] REFRESH MATERIALIZED VIEW CONCURRENTLY ${viewName};`,
      `[${new Date().toLocaleTimeString()}] Allocating worker threads...`,
      `[${new Date().toLocaleTimeString()}] Fetching fresh dataset indexes...`
    ]);

    let counter = 0;
    const interval = setInterval(() => {
      counter += 1;
      if (counter === 1) {
        setViewStateLogs(prev => [
          ...prev,
          `[${new Date().toLocaleTimeString()}] Acquiring concurrent lock (AccessShareLock, non-blocking readers)...`,
          `[${new Date().toLocaleTimeString()}] Scanning index identifiers...`
        ]);
      } else if (counter === 2) {
        setViewStateLogs(prev => [
          ...prev,
          `[${new Date().toLocaleTimeString()}] Merging delta updates into buffer memory streams...`,
          `[${new Date().toLocaleTimeString()}] Executing underlying relational aggregates...`
        ]);
      } else if (counter === 3) {
        clearInterval(interval);
        setRefreshingView(null);
        setViewStateLogs(prev => [
          ...prev,
          `[${new Date().toLocaleTimeString()}] CONCURRENT refresh finished cleanly in 1.48s. No active reader sessions were locked!`,
          `[${new Date().toLocaleTimeString()}] Materialized view contents updated.`
        ]);
        setViewDetailsMap(prev => ({
          ...prev,
          [viewName]: {
            ...prev[viewName],
            lastRefresh: "Just now"
          }
        }));
      }
    }, 500);
  };

  // Simulated Query Executions
  const handleRunQueries = () => {
    setIsRunningSandbox(true);
    setSandboxResponse(null);

    setTimeout(() => {
      setIsRunningSandbox(false);
      const querySelected = DDL_QUERIES[selectedQueryIdx];
      let plan = "";
      let rowsList: any[] = [];
      let execTime = "0.00 ms";

      if (querySelected.name.includes("Portfolio X-Ray")) {
        plan = `QUERY PLAN (PostgreSQL 16.2 Output):
--------------------------------------------------------------------------------------------------------------------------------------
Sort  (cost=18.42..18.43 rows=5 width=560) (actual time=0.232..0.234 rows=5 loops=1)
  Sort Key: (SUM((fh.weight_percentage * 0.50))) DESC
  Sort Method: quicksort  Memory: 25kB
  ->  Hash Join  (cost=4.20..18.36 rows=5 width=560) (actual time=0.082..0.211 rows=10 loops=1)
        Hash Cond: (st.sector_id = sec.id)
        ->  Hash Join  (cost=3.10..15.12 rows=10 width=450) (actual time=0.061..0.178 rows=10 loops=1)
              Hash Cond: (st.industry_id = ind.id)
              ->  Hash Join  (cost=2.00..12.50 rows=10 width=210) (actual time=0.045..0.125 rows=10 loops=1)
                    Hash Cond: (co.stock_id = st.id)
                    ->  HashAggregate  (cost=0.50..0.75 rows=10 width=32) (actual time=0.012..0.024 rows=10 loops=1)
                          ->  Append  (cost=0.00..0.35 rows=20 width=32) (actual time=0.003..0.010 rows=20 loops=1)
                                ->  Seq Scan on fund_holdings fh1  (cost=0.00..0.10 rows=10 width=32) (actual time=0.002..0.004 rows=10 loops=1)
                                ->  Seq Scan on fund_holdings fh2  (cost=0.00..0.15 rows=10 width=32) (actual time=0.002..0.004 rows=10 loops=1)
...
Execution Time: 0.238 ms
Planning Time: 0.145 ms`;
        rowsList = [
          { company_name: "HDFC Bank Ltd", symbol: "HDFCBANK", mcap_type: "LARGE_CAP", sector_name: "Financial Services", industry_name: "Private Sector Bank", aggregated_weight_percentage: "9.04%" },
          { company_name: "ICICI Bank Ltd", symbol: "ICICIBANK", mcap_type: "LARGE_CAP", sector_name: "Financial Services", industry_name: "Private Sector Bank", aggregated_weight_percentage: "7.55%" },
          { company_name: "Reliance Industries Ltd", symbol: "RELIANCE", mcap_type: "LARGE_CAP", sector_name: "Oil, Gas & Fuels", industry_name: "Refineries", aggregated_weight_percentage: "8.46%" },
          { company_name: "Infosys Ltd", symbol: "INFY", mcap_type: "LARGE_CAP", sector_name: "Information Technology", industry_name: "Software & Services", aggregated_weight_percentage: "5.62%" },
          { company_name: "Larsen & Toubro Ltd", symbol: "LT", mcap_type: "LARGE_CAP", sector_name: "Construction & Infrastructure", industry_name: "Industrial Core Engineering", aggregated_weight_percentage: "4.65%" },
          { company_name: "State Bank of India", symbol: "SBIN", mcap_type: "LARGE_CAP", sector_name: "Financial Services", industry_name: "Public Sector Bank", aggregated_weight_percentage: "4.04%" },
          { company_name: "ITC Ltd", symbol: "ITC", mcap_type: "LARGE_CAP", sector_name: "Consumer FMCG", industry_name: "Tobacco & Food Processing", aggregated_weight_percentage: "3.58%" },
          { company_name: "Axis Bank Ltd", symbol: "AXISBANK", mcap_type: "LARGE_CAP", sector_name: "Financial Services", industry_name: "Private Sector Bank", aggregated_weight_percentage: "3.38%" }
        ];
        execTime = "0.238 ms";
      } else if (querySelected.name.includes("Sector Exposure")) {
        plan = `QUERY PLAN (PostgreSQL 16.2 Output):
--------------------------------------------------------------------------------------------------------------------------------------
GroupAggregate  (cost=12.25..12.35 rows=5 width=64) (actual time=0.105..0.120 rows=4 loops=1)
  Group Key: sec.sector_name
  ->  Sort  (cost=12.25..12.26 rows=10 width=128) (actual time=0.091..0.093 rows=10 loops=1)
        Sort Key: sec.sector_name
        Sort Method: quicksort  Memory: 25kB
        ->  Nested Loop  (cost=0.15..12.10 rows=10 width=128) (actual time=0.021..0.075 rows=10 loops=1)
              ->  Seq Scan on fund_holdings fh  (cost=0.00..2.15 rows=10 width=64) (actual time=0.005..0.015 rows=10 loops=1)
              ->  Index Scan using stocks_pkey on stocks st  (cost=0.15..0.98 rows=1 width=64) (actual time=0.002..0.003 rows=1 loops=1)
...
Execution Time: 0.128 ms`;
        rowsList = [
          { sector_name: "Financial Services", sector_exposure_percentage: "34.25%" },
          { sector_name: "Information Technology", sector_exposure_percentage: "15.10%" },
          { sector_name: "Oil, Gas & Fuels", sector_exposure_percentage: "11.85%" },
          { sector_name: "Construction & Infrastructure", sector_exposure_percentage: "9.30%" },
          { sector_name: "Consumer FMCG", sector_exposure_percentage: "7.15%" }
        ];
        execTime = "0.128 ms";
      } else if (querySelected.name.includes("Diversification Score")) {
        plan = `QUERY PLAN (PostgreSQL 16.2 Output):
--------------------------------------------------------------------------------------------------------------------------------------
HashAggregate  (cost=18.50..19.10 rows=5 width=48) (actual time=0.145..0.155 rows=3 loops=1)
  Group Key: scheme_id
  ->  Seq Scan on fund_holdings  (cost=0.00..12.20 rows=1250 width=32) (actual time=0.010..0.082 rows=1250 loops=1)
Execution Time: 0.162 ms`;
        rowsList = [
          { scheme_id: "c3b313ef-f773-4537-8890-ffb861deabcd (PPFAS Flexi Cap)", HHI_score: "235.40", diversification_assessment: "WELL_DIVERSIFIED" },
          { scheme_id: "e7a111a0-cd92-4f32-8df2-ffc885de1123 (HDFC Top 100)", HHI_score: "1285.12", diversification_assessment: "WELL_DIVERSIFIED" },
          { scheme_id: "a3bcc9c1-8812-4aa8-91c2-fffde1123456 (SBI Bluechip)", HHI_score: "1682.40", diversification_assessment: "MODERATE_CONCENTRATION" },
          { scheme_id: "f8172bc3-12bc-44aa-aa86-ffd562bcacba (Nippon Small Cap)", HHI_score: "3250.60", diversification_assessment: "HIGH_CONCENTRATION_ALERT" }
        ];
        execTime = "0.162 ms";
      } else if (querySelected.name.includes("Cross-Fund Portfolio Overlap")) {
        plan = `QUERY PLAN (PostgreSQL 16.2 Output):
--------------------------------------------------------------------------------------------------------------------------------------
Nested Loop  (cost=0.30..25.40 rows=10 width=280) (actual time=0.052..0.198 rows=8 loops=1)
  ->  Hash Join  (cost=0.15..10.50 rows=10 width=128) (actual time=0.021..0.085 rows=10 loops=1)
        Hash Cond: (fh1.stock_id = fh2.stock_id)
        ->  Seq Scan on fund_holdings fh1  (cost=0.00..4.10 rows=80 width=64) (actual time=0.005..0.020 rows=80 loops=1)
        ->  Hash  (cost=0.10..0.10 rows=5 width=64) (actual time=0.010..0.010 rows=5 loops=1)
  ->  Index Scan using stocks_pkey on stocks s1  (cost=0.15..1.48 rows=1 width=150) (actual time=0.002..0.003 rows=1 loops=1)
Execution Time: 0.205 ms`;
        rowsList = [
          { company_name: "HDFC Bank Ltd", security_isin: "INE040A01034", weight_in_fund_1: "9.45%", weight_in_fund_2: "8.62%", overlap_contribution: "8.62%" },
          { company_name: "ICICI Bank Ltd", security_isin: "INE090A01021", weight_in_fund_1: "5.95%", weight_in_fund_2: "9.15%", overlap_contribution: "5.95%" },
          { company_name: "Reliance Industries Ltd", security_isin: "INE002A01018", weight_in_fund_1: "8.80%", weight_in_fund_2: "8.12%", overlap_contribution: "8.12%" },
          { company_name: "Larsen & Toubro Ltd", security_isin: "INE018A01030", weight_in_fund_1: "3.85%", weight_in_fund_2: "5.45%", overlap_contribution: "3.85%" },
          { company_name: "Infosys Ltd", security_isin: "INE009A01021", weight_in_fund_1: "6.12%", weight_in_fund_2: "5.12%", overlap_contribution: "5.12%" },
          { company_name: "State Bank of India", security_isin: "INE062A01020", weight_in_fund_1: "3.20%", weight_in_fund_2: "4.88%", overlap_contribution: "3.20%" },
          { company_name: "ITC Ltd", security_isin: "INE154A01025", weight_in_fund_1: "2.90%", weight_in_fund_2: "4.25%", overlap_contribution: "2.90%" },
          { company_name: "Axis Bank Ltd", security_isin: "INE238A01034", weight_in_fund_1: "2.65%", weight_in_fund_2: "4.10%", overlap_contribution: "2.65%" }
        ];
        execTime = "0.205 ms";
      } else {
        // Gemini RAG context loader
        plan = `QUERY PLAN (PostgreSQL 16.2 Output):
--------------------------------------------------------------------------------------------------------------------------------------
Hash Join  (cost=10.50..35.20 rows=1 width=1024) (actual time=0.410..0.485 rows=1 loops=1)
  Hash Cond: (uf.user_id = rm.scheme_id OR True)
  ->  Nested Loop  (cost=0.15..15.50 rows=1 width=512) (actual time=0.035..0.095 rows=1 loops=1)
        ->  Seq Scan on users u  (cost=0.00..1.10 rows=1 width=128) (actual time=0.004..0.006 rows=1 loops=1)
        ->  Index Scan using user_profiles_user_id ON user_profiles p  (cost=0.15..4.25 rows=1 width=384) (actual time=0.010..0.012 rows=1 loops=1)
  ->  Aggregate Aggregation of JSONB vectors (market_news / sebi_updates)
Execution Time: 0.492 ms`;
        rowsList = [
          {
            user_id: "a12a32bc-90a9-4b82-90ab-ffc58129abcd",
            email: "lavanyamehrish2005@gmail.com",
            tax_status: "RESIDENT_INDIVIDUAL",
            risk_tier: "AGGRESSIVE",
            risk_quiz_score: "85.00%",
            active_portfolio_sharpe: "1.62",
            active_portfolio_beta: "0.72",
            news_sentiment_recent: "[{'title': 'Nifty hits fresh peak as index trends up', 'sentiment': 0.72}]",
            rule_alerts: "[{'circular': 'SEBI/HO/IMD-II/P/2026/112', 'impact': 'CRITICAL', 'deadline': '2026-06-30'}]"
          }
        ];
        execTime = "0.492 ms";
      }

      setSandboxResponse({
        explainPlan: plan,
        rows: rowsList,
        executionTime: execTime
      });
    }, 600);
  };

  // Simulated REST API clients handler
  const handleRunSimulatedApi = (endpointStr?: string) => {
    const route = endpointStr || simulatedEndpoint;
    setIsSimulatingAPI(true);
    setSimulatedApiResponse(null);

    const randomLatency = +(3 + Math.random() * 8).toFixed(2); // simulated response latency in ms
    setTimeout(() => {
      setIsSimulatingAPI(false);
      setSimulatedLatency(randomLatency);

      // Routing logic
      if (route === "/api/health") {
        setSimulatedApiResponse({
          status: "healthy",
          environment: "development",
          database_connected: true,
          services: {
            amfi_nav_sync: "active",
            regulatory_scraper: "active",
            cams_kfin_parser: "active"
          },
          probes: {
            latency_ms: "0.45",
            connections_active: 8,
            max_pool_size: 20
          }
        });
      } else if (route === "/api/amcs") {
        const defaultAmcs = [
          { id: "4c81f7ba-6dd0-482a-a9f4-bc094bb814bc", amc_code: "PPFAS_AMC", name: "Parag Parikh Financial Advisory Services", registration_num: "MF/069/13/02", website: "https://amc.ppfas.com", funds_count: 5, is_active: true, created_at: "2026-03-12T08:00:00" },
          { id: "5a21bc34-a128-4e8c-b005-2dfd1d2345ef", amc_code: "SBI_MUTUAL", name: "SBI Funds Management Limited", registration_num: "MF/004/93/01", website: "https://www.sbimf.com", funds_count: 84, is_active: true, created_at: "2026-01-05T09:30:00" },
          { id: "9b3c4562-b118-490f-90ab-cf6ef0283451", amc_code: "HDFC_MUTUAL", name: "HDFC Asset Management Company Ltd", registration_num: "MF/044/00/06", website: "https://www.hdfcfund.com", funds_count: 102, is_active: true, created_at: "2026-02-18T10:15:00" },
          { id: "3f12a3bc-11a2-4a8e-bcde-5cb1bc678d23", amc_code: "ICICI_P_MUTUAL", name: "ICICI Prudential Asset Management Company", registration_num: "MF/003/93/05", website: "https://www.icicipruamc.com", funds_count: 120, is_active: true, created_at: "2026-01-10T11:00:00" }
        ];

        const filtered = defaultAmcs.filter(a => 
          !simQuerySearch || a.name.toLowerCase().includes(simQuerySearch.toLowerCase()) || a.amc_code.toLowerCase().includes(simQuerySearch.toLowerCase())
        ).slice(0, parseInt(simQueryLimit) || 10);

        setSimulatedApiResponse({
          items: filtered,
          pagination: {
            total_records: filtered.length,
            limit: parseInt(simQueryLimit) || 20,
            offset: 0,
            total_pages: 1,
            current_page: 1
          }
        });
      } else if (route === "/api/amcs/{id}") {
        setSimulatedApiResponse({
          id: "4c81f7ba-6dd0-482a-a9f4-bc094bb814bc",
          amc_code: "PPFAS_AMC",
          name: "Parag Parikh Financial Advisory Services",
          registration_num: "MF/069/13/02",
          website: "https://amc.ppfas.com",
          funds_count: 5,
          is_active: true,
          created_at: "2026-03-12T08:00:00",
          source_system: "amfi_extractor",
          ingestion_timestamp: "2026-06-08T06:00:00Z"
        });
      } else if (route === "/api/funds") {
        const defaultFunds = [
          { id: "d1e44ffd-66c3-4d43-982c-49779dfebdcb", scheme_code: "PPFAS_FLEXI", amc_id: "4c81f7ba-6dd0-482a-a9f4-bc094bb814bc", scheme_name: "Parag Parikh Flexi Cap Fund - Direct Growth", category: "Equity", isin_growth: "INF200K01018", launch_date: "2013-05-24", benchmark_name: "Nifty 500 TRI", is_active: true },
          { id: "e7512bc3-6cd3-4ee2-bac3-ffcb1b89cd12", scheme_code: "SBI_BLUECHIP", amc_id: "5a21bc34-a128-4e8c-b005-2dfd1d2345ef", scheme_name: "SBI Bluechip Fund - Direct Growth", category: "Equity", isin_growth: "INF200K01235", launch_date: "2006-02-14", benchmark_name: "Nifty 100 TRI", is_active: true },
          { id: "c8129ff2-bac4-4ab2-921c-5cb1628ca9bf", scheme_code: "HDFC_TOP100", amc_id: "9b3c4562-b118-490f-90ab-cf6ef0283451", scheme_name: "HDFC Top 100 Fund - Direct Growth", category: "Equity", isin_growth: "INF179K01124", launch_date: "1996-10-11", benchmark_name: "Nifty 100 TRI", is_active: true },
          { id: "8cb123cd-4ea8-4bb0-80ab-df89ca0123bc", scheme_code: "SBI_ARBITRAGE", amc_id: "5a21bc34-a128-4e8c-b005-2dfd1d2345ef", scheme_name: "SBI Arbitrage Opportunities Fund - Direct Growth", category: "Hybrid", isin_growth: "INF200K01452", launch_date: "2006-11-03", benchmark_name: "Nifty 50 Arbitrage Index", is_active: true }
        ];

        let filtered = defaultFunds.filter(f => 
          (!simQueryCategory || f.category.toLowerCase().includes(simQueryCategory.toLowerCase())) &&
          (!simQuerySearch || f.scheme_name.toLowerCase().includes(simQuerySearch.toLowerCase()) || f.isin_growth.toLowerCase().includes(simQuerySearch.toLowerCase()))
        ).slice(0, parseInt(simQueryLimit) || 10);

        setSimulatedApiResponse({
          items: filtered,
          pagination: {
            total_records: filtered.length,
            limit: parseInt(simQueryLimit) || 20,
            offset: 0,
            total_pages: 1,
            current_page: 1
          }
        });
      } else if (route === "/api/funds/{id}/nav-history") {
        setSimulatedApiResponse({
          items: [
            { id: "1a8b92cd-44ab-4e2a-bcde-5cb16ea11d23", scheme_id: "d1e44ffd-66c3-4d43-982c-49779dfebdcb", nav_date: "2026-06-08", nav_value: 84.156 },
            { id: "2b9c03de-55bc-5f3b-cdef-6dc27fb22e34", scheme_id: "d1e44ffd-66c3-4d43-982c-49779dfebdcb", nav_date: "2026-06-07", nav_value: 83.910 },
            { id: "3c0d14ef-66cd-6g4c-defg-7ed38gc33f45", scheme_id: "d1e44ffd-66c3-4d43-982c-49779dfebdcb", nav_date: "2026-06-06", nav_value: 83.910 },
            { id: "4d1e25fg-77de-7h5d-efgh-8fe49hd44g56", scheme_id: "d1e44ffd-66c3-4d43-982c-49779dfebdcb", nav_date: "2026-06-05", nav_value: 84.052 },
            { id: "5e2f36hi-88ef-8i6e-fghi-9gf50ie55h67", scheme_id: "d1e44ffd-66c3-4d43-982c-49779dfebdcb", nav_date: "2026-06-04", nav_value: 83.421 }
          ].slice(0, parseInt(simQueryLimit) || 5),
          pagination: {
            total_records: 1250,
            limit: parseInt(simQueryLimit) || 5,
            offset: 0,
            total_pages: Math.ceil(1250 / (parseInt(simQueryLimit) || 5)),
            current_page: 1
          }
        });
      } else if (route === "/api/funds/{id}/holdings") {
        setSimulatedApiResponse({
          items: [
            { id: "a1a892cd-b4ab-1234-bcde-5cb16ea11d23", scheme_id: "d1e44ffd-66c3-4d43-982c-49779dfebdcb", holding_date: "2026-05-31", company_name: "HDFC Bank Ltd", security_isin: "INE040A01034", weight_percentage: 9.45, sector_name: "Financial Services" },
            { id: "b2b9c03d-c5bc-5678-cdef-6dc27fb22e34", scheme_id: "d1e44ffd-66c3-4d43-982c-49779dfebdcb", holding_date: "2026-05-31", company_name: "ITC Ltd", security_isin: "INE154A01025", weight_percentage: 7.82, sector_name: "Consumer FMCG" },
            { id: "c3c0d14e-d6cd-9012-defg-7ed38gc33f45", scheme_id: "d1e44ffd-66c3-4d43-982c-49779dfebdcb", holding_date: "2026-05-31", company_name: "Bajaj Holdings & Investment Ltd", security_isin: "INE118A01012", weight_percentage: 7.15, sector_name: "Financial Services" },
            { id: "d4d1e25f-e7de-3456-efgh-8fe49hd44g56", scheme_id: "d1e44ffd-66c3-4d43-982c-49779dfebdcb", holding_date: "2026-05-31", company_name: "ICICI Bank Ltd", security_isin: "INE090A01021", weight_percentage: 5.92, sector_name: "Financial Services" },
            { id: "e5e2f36h-f8ef-7890-fghi-9gf50ie55h67", scheme_id: "d1e44ffd-66c3-4d43-982c-49779dfebdcb", holding_date: "2026-05-31", company_name: "Microsoft Corp (International Stock)", security_isin: "US5949181045", weight_percentage: 5.12, sector_name: "Information Technology" }
          ].slice(0, parseInt(simQueryLimit) || 5),
          pagination: {
            total_records: 24,
            limit: parseInt(simQueryLimit) || 5,
            offset: 0,
            total_pages: 5,
            current_page: 1
          }
        });
      } else if (route === "/api/ipos") {
        setSimulatedApiResponse({
          items: [
            { id: "7a21be12-9011-4fc3-bcde-12903bc1fdba", company_name: "Hyundai Motor India Limited", symbol: "HYUNDAI", issue_size_crores: 27856.0, price_band_min: 1860, price_band_max: 1960, open_date: "2026-02-15", close_date: "2026-02-18", gmp_approx: 95.0, status: "CLOSED" },
            { id: "8b32cf23-0122-4a8e-bcde-23014cd2fecb", company_name: "Swiggy Limited", symbol: "SWIGGY", issue_size_crores: 11327.0, price_band_min: 371, price_band_max: 390, open_date: "2026-05-10", close_date: "2026-05-14", gmp_approx: 15.0, status: "CLOSED" },
            { id: "9c43dg34-1233-4b9f-defg-34125de3gfda", company_name: "National Stock Exchange of India (NSE)", symbol: "NSE", issue_size_crores: 15000.0, price_band_min: 3200, price_band_max: 3350, open_date: "2026-07-01", close_date: "2026-07-05", gmp_approx: 950.0, status: "UPCOMING" }
          ],
          pagination: {
            total_records: 3,
            limit: 10,
            offset: 0,
            total_pages: 1,
            current_page: 1
          }
        });
      } else if (route === "/api/nfos") {
        setSimulatedApiResponse({
          items: [
            { id: "3a8b2bc3-f7a3-4b2a-89bc-cb1eaabcd123", amc_name: "SBI Mutual Fund", scheme_name: "SBI Manufacturing Momentum Fund", category: "Thematic Equity", open_date: "2026-06-01", close_date: "2026-06-15" },
            { id: "4b9c3cd4-08b4-4c3b-90cd-dc2ebdcef234", amc_name: "HDFC Mutual Fund", scheme_name: "HDFC Nifty Realty Index Fund", category: "Sector Index Equity", open_date: "2026-05-18", close_date: "2026-06-01" },
            { id: "5c0d4de5-19c5-4d4c-a1de-ed3fcd101234", amc_name: "Parag Parikh Mutual Fund", scheme_name: "Parag Parikh Arbitrage Fund", category: "Arbitrage Hybrid", open_date: "2026-06-12", close_date: "2026-06-26" }
          ],
          pagination: {
            total_records: 3,
            limit: 10,
            offset: 0,
            total_pages: 1,
            current_page: 1
          }
        });
      } else if (route === "/api/sebi-updates") {
        const defaultSebi = [
          { id: "9812bc34-a1cd-4fef-bcde-5912aabc1fde", circular_id: "SEBI/HO/IMD-II/P/2026/112", publish_date: "2026-05-28", title: "Streamlining of Mutual Fund Scheme Categorizations & Overseas Asset Limits", category: "Mutual Funds", extracted_summary: "Establishes a centralized framework to review real-time indices breaches. Clears additional $1.5 Billion limits buffer for foreign equity investment instruments under transient windows.", regulatory_impact_level: "HIGH", compliance_deadline: "2026-08-31" },
          { id: "0923cd45-b2de-4gfg-cdef-6023bbcd2gef", circular_id: "SEBI/HO/IMD/DF3/CIR/P/2026/45", publish_date: "2026-04-12", title: "Enhanced Audit Trail and Log Security Mandates for AMCs", category: "Compliance", extracted_summary: "Instructs custody agents and AMC tech leads to log complete backend activities to temper flash trades manipulation risk.", regulatory_impact_level: "MEDIUM", compliance_deadline: "2026-07-15" },
          { id: "1a34de56-c3ef-4hhi-defg-7134ccde3hfg", circular_id: "SEBI/HO/IMD-II/FCS/P/2026/18", publish_date: "2026-06-05", title: "Filing and Disclosures Protocols for NFO Launching Advertisements", category: "Marketing", extracted_summary: "Demands prominent visibility for underlying riskometers and risk factors in digital and television commercials.", regulatory_impact_level: "LOW", compliance_deadline: "2026-09-01" }
        ];

        let filtered = defaultSebi.filter(s => 
          !simQueryImpact || s.regulatory_impact_level.toUpperCase() === simQueryImpact.toUpperCase()
        );

        setSimulatedApiResponse({
          items: filtered,
          pagination: {
            total_records: filtered.length,
            limit: 10,
            offset: 0,
            total_pages: 1,
            current_page: 1
          }
        });
      }
    }, 450);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans antialiased selection:bg-emerald-500/30 selection:text-emerald-300">
      {/* Header Bar */}
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur sticky top-0 z-50 px-6 py-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-emerald-600 text-white p-2.5 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Cpu className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-[10px] bg-slate-800 text-emerald-400 font-mono tracking-widest px-2 py-0.5 rounded border border-slate-700 uppercase font-bold">
              PG16 Architect Engine
            </span>
            <h1 id="app-title" className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              Investment Compass <span className="text-slate-400 font-light">Schema Studio</span>
            </h1>
          </div>
        </div>

        {/* Global DDL Script Actions */}
        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <button
            id="copy-complete-ddl"
            onClick={() => {
              const fullDdl = `${EXTENSIONS_DDL}\n\n${INVESTMENT_TABLES.map(t => `-- Table: ${t.tableName}\n${t.ddl}`).join("\n\n")}\n\n${PARTITIONING_DDL}\n\n${INDEXES_DDL}\n\n${MATERIALIZED_VIEWS_DDL}`;
              handleCopy(fullDdl, "complete_ddl");
            }}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-950/20 active:scale-[0.98] transition-all"
          >
            {copiedText && copiedType === "complete_ddl" ? (
              <>
                <Check className="w-3.5 h-3.5" /> Copied Complete DDL Script!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" /> Copy Complete 32-Table DDL
              </>
            )}
          </button>
        </div>
      </header>

      {/* Quick Core Context Banner */}
      <div className="bg-slate-900 border-b border-slate-800 px-6 py-3 flex items-center justify-between text-xs text-slate-300">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <span className="flex items-center gap-1.5 text-slate-400">
            <Database className="w-3.5 h-3.5 text-emerald-500" /> Dialect: <b className="text-slate-200">PostgreSQL 16+</b>
          </span>
          <span className="flex items-center gap-1.5 text-slate-400">
            <Layers className="w-3.5 h-3.5 text-emerald-500" /> Database Stack Levels: <b className="text-slate-200">32 Explicit Tables</b>
          </span>
          <span className="flex items-center gap-1.5 text-slate-400">
            <Calendar className="w-3.5 h-3.5 text-emerald-500" /> Time-Series Optimize: <b className="text-slate-200">Monthly RANGES</b>
          </span>
          <span className="flex items-center gap-1.5 text-slate-400">
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" /> Analytics: <b className="text-slate-200">7 Materialized Views</b>
          </span>
        </div>
        <span className="hidden lg:inline text-slate-500 font-mono text-[10px]">
          UTC Connection: Active
        </span>
      </div>

      {/* Main Container Grid */}
      <div className="flex-1 flex flex-col md:flex-row">
        
        {/* Navigation Sidebar Drawer */}
        <aside className="w-full md:w-64 bg-slate-900/40 md:border-r border-slate-800 p-4 space-y-2 shrink-0">
          <span className="text-[10px] text-slate-500 uppercase tracking-widest font-mono font-bold block mb-2 px-2">
            Workspace Modules
          </span>

          <button
            id="nav-tab-ddl"
            onClick={() => setActiveTab("ddl")}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold text-left transition-all ${
              activeTab === "ddl"
                ? "bg-emerald-950/50 text-emerald-400 border border-emerald-800/60"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
            }`}
          >
            <span className="flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-500" /> Schema Explorer (DDL)
            </span>
            <span className="text-[10px] bg-slate-800 px-1.5 py-0.5 rounded text-slate-400">32</span>
          </button>

          <button
            id="nav-tab-partitioning"
            onClick={() => setActiveTab("partitioning")}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold text-left transition-all ${
              activeTab === "partitioning"
                ? "bg-emerald-950/50 text-emerald-400 border border-emerald-800/60"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
            }`}
          >
            <span className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-theme-orange" /> Time-Series Partitioning
            </span>
            <span className="text-[10px] bg-slate-800 px-1.5 py-0.5 rounded text-theme-orange uppercase font-bold">Safe</span>
          </button>

          <button
            id="nav-tab-indexes"
            onClick={() => setActiveTab("indexes")}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold text-left transition-all ${
              activeTab === "indexes"
                ? "bg-emerald-950/50 text-emerald-400 border border-emerald-800/60"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
            }`}
          >
            <span className="flex items-center gap-2">
              <Search className="w-4 h-4 text-sky-400" /> Performance Indexes
            </span>
            <span className="text-[10px] text-sky-400 font-mono">GIN/TRGM</span>
          </button>

          <button
            id="nav-tab-mviews"
            onClick={() => setActiveTab("mviews")}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold text-left transition-all ${
              activeTab === "mviews"
                ? "bg-emerald-950/50 text-emerald-400 border border-emerald-800/60"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
            }`}
          >
            <span className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-purple-400" /> Materialized Views
            </span>
            <span className="text-[10px] bg-purple-950 text-purple-300 px-1.5 py-0.5 rounded">7 Views</span>
          </button>

          <button
            id="nav-tab-queries"
            onClick={() => setActiveTab("queries")}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold text-left transition-all ${
              activeTab === "queries"
                ? "bg-emerald-950/50 text-emerald-400 border border-emerald-800/60"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
            }`}
          >
            <span className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-amber-500 animate-pulse" /> Analytics Query Sandbox
            </span>
            <span className="text-[10px] bg-emerald-900/50 text-emerald-300 px-1.5 py-0.5 rounded">Live Run</span>
          </button>

          <button
            id="nav-tab-strategies"
            onClick={() => setActiveTab("strategies")}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold text-left transition-all ${
              activeTab === "strategies"
                ? "bg-emerald-950/50 text-emerald-400 border border-emerald-800/60"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
            }`}
          >
            <span className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-teal-400" /> Recovery & Tuning
            </span>
            <span className="text-[10px] text-teal-400 font-mono font-bold">RTO/RPO</span>
          </button>

          <button
            id="nav-tab-er"
            onClick={() => setActiveTab("er")}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold text-left transition-all ${
              activeTab === "er"
                ? "bg-emerald-950/50 text-emerald-400 border border-emerald-800/60"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
            }`}
          >
            <span className="flex items-center gap-2">
              <GitMerge className="w-4 h-4 text-rose-400" /> ER Relationship Blueprint
            </span>
            <span className="text-[10px] text-rose-400 font-mono font-bold">MAP</span>
          </button>

          <button
            id="nav-tab-backend"
            onClick={() => {
              setActiveTab("backend");
              // Trigger initial health check simulation
              handleRunSimulatedApi("/api/health");
            }}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold text-left transition-all ${
              activeTab === "backend"
                ? "bg-emerald-950/50 text-emerald-400 border border-emerald-800/60"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
            }`}
          >
            <span className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-emerald-400 animate-pulse" /> FastAPI Production Backend
            </span>
            <span className="text-[10px] bg-emerald-950 text-emerald-400 px-1.5 py-0.5 rounded font-bold uppercase fontSize-9">API</span>
          </button>

          <div className="pt-6 border-t border-slate-800/80 mt-6 px-1 space-y-3.5">
            <span className="text-[10px] text-slate-500 uppercase font-mono block">Schema Health Parameters</span>
            <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-850 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Primary Keys</span>
                <span className="font-mono text-emerald-400 font-bold">UUIDv4</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Soft Delete checks</span>
                <span className="font-mono text-emerald-400">is_active</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Timestamps</span>
                <span className="font-mono text-emerald-400">TIMESTAMPTZ</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Lineage Columns</span>
                <span className="font-mono text-emerald-400">Included</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Dynamic Display Console */}
        <main className="flex-1 p-6 md:p-8 overflow-y-auto space-y-6">

          {/* TAB 1: SCHEMA BUILDER DDL */}
          {activeTab === "ddl" && (
            <div className="space-y-6">
              
              {/* Filter controls layer */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-1.5">
                      <Database className="w-5 h-5 text-emerald-500" /> Core Explicit DDL Master
                    </h3>
                    <p className="text-xs text-slate-400">
                      Explore the architectural model mapping out 32 custom tables complete with exact indexes, source lineage tracking, and constraint parameters.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto">
                    <div className="relative flex-1 sm:w-64">
                      <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                      <input
                        id="table-search"
                        type="text"
                        placeholder="Search tables..."
                        value={searchTableQuery}
                        onChange={(e) => setSearchTableQuery(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
                      />
                    </div>
                  </div>
                </div>

                {/* Layer Quick Tags */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2">
                  {layers.map((layer) => (
                    <button
                      key={layer}
                      onClick={() => setSelectedLayer(layer)}
                      className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                        selectedLayer === layer
                          ? "bg-emerald-600 text-white font-medium shadow shadow-emerald-950"
                          : "bg-slate-950/80 text-slate-400 border border-slate-800/80 hover:text-slate-300"
                      }`}
                    >
                      {layer}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grid representation */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                
                {/* Left Table Directory List */}
                <div className="lg:col-span-4 bg-slate-900/40 border border-slate-800 rounded-xl overflow-hidden">
                  <div className="bg-slate-900 px-4 py-3 border-b border-slate-850 flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">
                      Tables in Selected Layer ({filteredTables.length})
                    </span>
                  </div>
                  <div className="divide-y divide-slate-850 max-h-[450px] overflow-y-auto">
                    {filteredTables.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500">
                        No tables identified matching search.
                      </div>
                    ) : (
                      filteredTables.map((t) => (
                        <button
                          key={t.tableName}
                          onClick={() => setSelectedTable(t.tableName)}
                          className={`w-full text-left p-3 text-xs flex flex-col gap-1 transition-all ${
                            selectedTable === t.tableName
                              ? "bg-emerald-950/30 border-l-2 border-emerald-500"
                              : "hover:bg-slate-900/60"
                          }`}
                        >
                          <span className="font-semibold text-white font-mono flex items-center justify-between">
                            {t.tableName}
                            {t.tableName === "nav_history" && (
                              <span className="text-[9px] bg-amber-950/80 border border-amber-900 text-theme-orange px-1 rounded uppercase font-bold">
                                Partitioned
                              </span>
                            )}
                          </span>
                          <span className="text-[10px] text-slate-405 leading-relaxed truncate block max-w-full">
                            {t.description}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                {/* Right Interactive Code Frame */}
                <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col">
                  
                  {/* Top Bar descriptor */}
                  <div className="bg-slate-950 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-850">
                    <div className="space-y-1">
                      <span className="text-[10px] font-mono text-emerald-400 tracking-wider block font-bold">
                        {activeTableRecord.layerName.toUpperCase()}
                      </span>
                      <h4 className="text-sm font-semibold text-white font-mono flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-emerald-500" /> {activeTableRecord.tableName}.sql
                      </h4>
                    </div>
                    
                    <button
                      id={`copy-table-${activeTableRecord.tableName}`}
                      onClick={() => handleCopy(activeTableRecord.ddl, activeTableRecord.tableName)}
                      className="text-xs bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 px-3 py-2 rounded-lg text-slate-300 font-medium flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
                    >
                      {copiedText && copiedType === activeTableRecord.tableName ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copy SQL DDL
                        </>
                      )}
                    </button>
                  </div>

                  {/* Core Description of entity model constraints */}
                  <div className="bg-slate-900 p-4 border-b border-slate-850 text-xs text-slate-300 leading-relaxed space-y-2">
                    <span className="text-[10px] text-slate-500 uppercase tracking-widest font-mono font-bold block">
                      Table Design Annotations:
                    </span>
                    <p>{activeTableRecord.description}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="bg-slate-950 text-slate-400 px-2.5 py-1 rounded text-[10px] font-mono">
                        PK: UUID (gen_random_uuid())
                      </span>
                      <span className="bg-slate-950 text-slate-400 px-2.5 py-1 rounded text-[10px] font-mono">
                        TIMESTAMPTZ: is_active, deleted_at, created_at, updated_at
                      </span>
                      <span className="bg-slate-950 text-slate-400 px-2.5 py-1 rounded text-[10px] font-mono">
                        Lineage: source_system, ingestion_timestamp
                      </span>
                    </div>
                  </div>

                  {/* Schema Syntax Grid */}
                  <div className="bg-slate-950 p-5 overflow-auto font-mono text-xs leading-relaxed max-h-[380px] text-slate-200">
                    <pre className="whitespace-pre">
                      <code>{activeTableRecord.ddl}</code>
                    </pre>
                  </div>
                </div>

              </div>

              {/* Database Extensions Section */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="bg-slate-910 p-4 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Briefcase className="w-4 h-4 text-emerald-500" /> Core Prerequisite System Extensions
                  </h3>
                  <button
                    id="copy-extensions-ddl"
                    onClick={() => handleCopy(EXTENSIONS_DDL, "extensions")}
                    className="text-xs text-slate-300 hover:text-white bg-slate-950 p-1.5 px-3 rounded border border-slate-800 flex items-center gap-1"
                  >
                    {copiedText && copiedType === "extensions" ? "Copied Extensions DDL!" : "Copy Extensions"}
                  </button>
                </div>
                <div className="bg-slate-950 p-5 text-xs text-slate-300 leading-relaxed font-mono overflow-auto">
                  <pre className="whitespace-pre"><code>{EXTENSIONS_DDL}</code></pre>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: TIME-SERIES RANGE PARTITIONING */}
          {activeTab === "partitioning" && (
            <div className="space-y-6">
              
              {/* Descriptor Header Card */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex items-start gap-4">
                  <div className="bg-amber-950/60 p-3 rounded-lg border border-amber-900 text-theme-orange">
                    <Calendar className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">
                      PostgreSQL 16 High-Performance Partitioning Matrix
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      To support millions of records inside <code className="text-emerald-400 font-mono">nav_history</code>, Investment Compass utilizes PostgreSQL RANGE partitioning on the central <code className="text-emerald-400 font-mono">nav_date</code> attribute. This prevents index bloat, reduces scan times, and aggregates analytics smoothly.
                    </p>
                  </div>
                </div>

                {/* Partition Diagram Matrix */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-4">
                  
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 font-mono block font-bold uppercase">Partition Range 1</span>
                    <span className="text-xs font-semibold text-white font-mono block">nav_history_2026_01</span>
                    <p className="text-[11px] text-slate-400">Jan 1, 2026 to Feb 1, 2026</p>
                    <span className="text-[10px] text-emerald-400 bg-emerald-950 px-1.5 py-0.5 rounded inline-block">ReadOnly Active</span>
                  </div>

                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 font-mono block font-bold uppercase">Partition Range 2</span>
                    <span className="text-xs font-semibold text-white font-mono block">nav_history_2026_02</span>
                    <p className="text-[11px] text-slate-400">Feb 1, 2026 to Mar 1, 2026</p>
                    <span className="text-[10px] text-emerald-400 bg-emerald-950 px-1.5 py-0.5 rounded inline-block">ReadOnly Active</span>
                  </div>

                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-805 space-y-1">
                    <span className="text-[10px] text-slate-500 font-mono block font-bold uppercase">Partition Range 3</span>
                    <span className="text-xs font-semibold text-white font-mono block">nav_history_2026_03</span>
                    <p className="text-[11px] text-slate-400">Mar 1, 2026 to Apr 1, 2026</p>
                    <span className="text-[10px] text-emerald-400 bg-emerald-950 px-1.5 py-0.5 rounded inline-block">ReadOnly Active</span>
                  </div>

                  <div className="bg-slate-950 p-4 rounded-xl border border-2 border-emerald-500/40 space-y-1 shadow shadow-emerald-900/10">
                    <span className="text-[10px] text-emerald-400 font-mono block font-bold uppercase">Hot Write Partition</span>
                    <span className="text-xs font-semibold text-white font-mono block">nav_history_2026_06</span>
                    <p className="text-[11px] text-slate-400">Jun 1, 2026 to Jul 1, 2026</p>
                    <span className="text-[10px] text-amber-400 bg-amber-950 px-1.5 py-0.5 rounded inline-block">Writes Active</span>
                  </div>

                </div>
              </div>

              {/* Automated Partitioning PLSQL */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="bg-slate-910 p-4 border-b border-slate-800 flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                      PL/pgSQL Trigger Automation & Pre-built partitions
                    </h3>
                    <p className="text-[10px] text-slate-400 leading-relaxed font-light mt-0.5">
                      Ensures future partitions are generated ahead of schedule. Keeps writes flowing cleanly on market opens.
                    </p>
                  </div>
                  
                  <button
                    id="copy-partitioning-ddl"
                    onClick={() => handleCopy(PARTITIONING_DDL, "partitioning_ddl")}
                    className="text-xs bg-slate-950 hover:bg-slate-800 border border-slate-800 px-3 py-1.5 rounded text-slate-300 font-medium flex items-center gap-1.5"
                  >
                    {copiedText && copiedType === "partitioning_ddl" ? "Copied Partition DDL!" : "Copy Partition scripts"}
                  </button>
                </div>
                <div className="bg-slate-950 p-5 font-mono text-xs overflow-auto leading-relaxed max-h-[450px]">
                  <pre className="text-slate-200"><code>{PARTITIONING_DDL}</code></pre>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: INDEX DIRECTORY */}
          {activeTab === "indexes" && (
            <div className="space-y-6">
              
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <h3 className="text-base font-bold text-white flex items-center gap-1.5">
                  <Search className="w-5 h-5 text-sky-400" /> Database Index Optimization Strategy
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
                  We configure specialized indexes so that searching for mutual funds, retrieving time-series metrics, and identifying text variables operates within high performance thresholds (<code className="text-emerald-400 font-mono">under 5ms</code>).
                </p>

                {/* Index Types Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
                  
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                      <h4 className="text-xs font-bold text-white font-mono">Composite B-Tree Indexes</h4>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Indexes combined keys such as <code className="text-slate-300">(scheme_id, nav_date)</code> or <code className="text-slate-300">(amc_id, category_id)</code> to optimize range sorting and multi-key where lookups.
                    </p>
                  </div>

                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"></span>
                      <h4 className="text-xs font-bold text-white font-mono">GIN Indexes for Analytics</h4>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Enables General Inverted Indexes on text segments and JSONB keys targeting <code className="text-slate-300">news_content</code> and alert trigger criteria payloads.
                    </p>
                  </div>

                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-sky-500 inline-block"></span>
                      <h4 className="text-xs font-bold text-white font-mono">Trigram Search Fuzzy Matching</h4>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Establishes a Trigram GIST search index allowing partial name searches on AMCs or Schemes, correcting user typos on the fly.
                    </p>
                  </div>

                </div>
              </div>

              {/* Interactive Fuzzy Trigram Search Simulator */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Simulator Inputs */}
                <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2">
                      Fuzzy Trigram Index matching sandbox
                    </h4>
                    <p className="text-xs text-slate-400 mb-4 font-light leading-relaxed">
                      Simulate the optimizer evaluating custom trigram indexes using the <code className="text-slate-300">pg_trgm</code> module. Type any key combination (e.g. "Parag", "sbi", "hdfc") and run the matching trial.
                    </p>

                    <div className="space-y-3">
                      <label className="text-[10px] text-slate-500 font-mono block">USER SEARCH INPUT VALUE:</label>
                      <input
                        id="indexes-sandbox-search"
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-slate-950 text-xs text-slate-100 rounded-lg p-2.5 border border-slate-800 focus:outline-none focus:border-sky-400"
                        placeholder="e.g. Parag Parikh Flexi"
                      />
                      
                      <button
                        id="run-index-simulation"
                        onClick={handleSimulateIndexSearch}
                        disabled={isSimulatingSpeed}
                        className="w-full mt-2 bg-sky-600 hover:bg-sky-500 text-white font-semibold text-xs py-2.5 rounded-lg active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                      >
                        {isSimulatingSpeed ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" /> Evaluating Index cost matrix...
                          </>
                        ) : (
                          <>
                            <Zap className="w-4 h-4 text-white" /> Evaluate Query Optimizer Plan
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="pt-4 mt-6 border-t border-slate-800">
                    <span className="text-[10px] text-sky-400 font-mono font-bold uppercase block mb-1">TRGM Index Mapping:</span>
                    <div className="bg-slate-955 p-2 rounded text-[11px] text-slate-400 font-mono">
                      CREATE INDEX idx_scheme_name_trgm ON mutual_fund_schemes USING GIST (scheme_name gist_trgm_ops);
                    </div>
                  </div>
                </div>

                {/* Simulator Outputs */}
                <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-xl overflow-hidden flex flex-col min-h-[300px]">
                  <div className="bg-slate-900 px-4 py-2.5 border-b border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-mono text-slate-305 flex items-center gap-1.5">
                      <Terminal className="w-4 h-4 text-sky-400" /> Explain Plan Console
                    </span>
                    <span className="text-[10px] bg-sky-950 text-sky-400 border border-sky-900 px-1.5 py-0.5 rounded font-mono font-bold">
                      Postgres 16 Optimizer
                    </span>
                  </div>
                  
                  <div className="flex-1 p-4 font-mono text-xs overflow-y-auto space-y-3 bg-slate-950/80">
                    {isSimulatingSpeed ? (
                      <div className="text-slate-500 py-12 text-center text-xs animate-pulse">
                        Resolving execution pathways... Scanning index leaves.
                      </div>
                    ) : simResults ? (
                      <div className="space-y-4">
                        <div className="bg-sky-950/30 border border-sky-900/40 rounded-lg p-3 space-y-1">
                          <span className="text-[9px] text-sky-400 font-bold block uppercase">Index Path Selected:</span>
                          <span className="text-xs font-bold text-white block">{simMatchedIndex}</span>
                        </div>
                        <pre className="text-slate-300 leading-relaxed whitespace-pre-wrap">{simResults}</pre>
                      </div>
                    ) : (
                      <div className="text-slate-500 py-12 text-center text-xs space-y-1">
                        <p>No query was executed yet.</p>
                        <p className="text-[10px] text-slate-650 font-light">Click "Evaluate Query Optimizer Plan" to run simulation.</p>
                      </div>
                    )}
                  </div>
                </div>

              </div>

              {/* Complete Index DDL script */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="bg-slate-910 p-4 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                    Full Indexes Compilation Script
                  </h3>
                  <button
                    id="copy-indexes-ddl"
                    onClick={() => handleCopy(INDEXES_DDL, "indexes_sql")}
                    className="text-xs text-slate-300 hover:text-white bg-slate-955 p-1.5 px-3 rounded border border-slate-800 flex items-center gap-1"
                  >
                    {copiedText && copiedType === "indexes_sql" ? "Copied Script!" : "Copy Indexes"}
                  </button>
                </div>
                <div className="bg-slate-950 p-5 font-mono text-xs overflow-auto leading-relaxed max-h-[350px]">
                  <pre className="text-slate-200"><code>{INDEXES_DDL}</code></pre>
                </div>
              </div>

            </div>
          )}

          {/* TAB 4: MATERIALIZED VIEWS */}
          {activeTab === "mviews" && (
            <div className="space-y-6">
              
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <h3 className="text-base font-bold text-white flex items-center gap-1.5">
                  <RefreshCw className="w-5 h-5 text-purple-400" /> Materialized Views Aggregation Grid
                </h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  To provide direct response profiles for rankings and comparisons without running expensive, deep calculations repeatedly, Investment Compass utilizes 7 distinct Materialized Views. These views are refreshed concurrently to prevent locking user reads.
                </p>
              </div>

              {/* Materialized views list representation */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                
                {/* List selector */}
                <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                  <div className="bg-slate-950 px-4 py-3 border-b border-slate-850">
                    <span className="text-xs font-semibold text-white">7 Registered Materialized Views</span>
                  </div>
                  <div className="divide-y divide-slate-850">
                    {Object.keys(viewDetailsMap).map((mvKey) => {
                      const details = viewDetailsMap[mvKey];
                      return (
                        <div key={mvKey} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/40">
                          <div className="space-y-1">
                            <span className="font-mono text-xs font-semibold text-white block">
                              {mvKey}
                            </span>
                            <div className="flex items-center gap-3 text-[10px] text-slate-400">
                              <span>Cached Rows: <b>{details.totalRows}</b></span>
                              <span>Synced: <b>{details.lastRefresh}</b></span>
                            </div>
                          </div>
                          
                          <button
                            id={`refresh-${mvKey}`}
                            onClick={() => handleRefreshView(mvKey)}
                            disabled={refreshingView !== null}
                            className="bg-purple-900 hover:bg-purple-800 text-purple-100 border border-purple-804 p-1.5 px-3 rounded text-[10px] font-semibold active:scale-[0.98] transition-all shrink-0 flex items-center gap-1"
                          >
                            <RefreshCw className={`w-3 h-3 ${refreshingView === mvKey ? "animate-spin" : ""}`} /> Concurrent Refresh
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* View refresh progress logs console */}
                <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-xl overflow-hidden flex flex-col h-[400px]">
                  <div className="bg-slate-909 px-4 py-2.5 border-b border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-mono text-slate-300 flex items-center gap-1.5">
                      <Terminal className="w-4 h-4 text-purple-400" /> Concurrent Refreshing Console
                    </span>
                    <span className="text-[10px] bg-purple-950 text-purple-400 border border-purple-900 px-1.5 py-0.5 rounded font-mono font-bold">
                      pg_cron sync
                    </span>
                  </div>

                  <div className="flex-1 p-4 font-mono text-xs overflow-y-auto space-y-2 bg-slate-950/80">
                    {viewStateLogs.length === 0 ? (
                      <div className="text-slate-500 py-24 text-center">
                        <RefreshCw className="w-8 h-8 text-slate-700 mx-auto mb-2 animate-spin-slow" />
                        <p>No refresh operations currently active.</p>
                        <p className="text-[10px] text-slate-650 font-light mt-1">Click "Concurrent Refresh" on any Materialized View to observe.</p>
                      </div>
                    ) : (
                      viewStateLogs.map((log, lIdx) => (
                        <div key={lIdx} className="text-slate-300 whitespace-pre-wrap leading-relaxed">
                          {log}
                        </div>
                      ))
                    )}
                  </div>
                </div>

              </div>

              {/* Complete materialized views DDL SQL */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="bg-slate-910 p-4 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                    Full Views & Concurrent Refresh DDL Configuration
                  </h3>
                  <button
                    id="copy-mviews-ddl"
                    onClick={() => handleCopy(MATERIALIZED_VIEWS_DDL, "mviews_sql")}
                    className="text-xs text-slate-300 hover:text-white bg-slate-955 p-1.5 px-3 rounded border border-slate-800 flex items-center gap-1"
                  >
                    {copiedText && copiedType === "mviews_sql" ? "Copied Views Script!" : "Copy Views DDL"}
                  </button>
                </div>
                <div className="bg-slate-950 p-5 font-mono text-xs overflow-auto leading-relaxed max-h-[350px]">
                  <pre className="text-slate-201"><code>{MATERIALIZED_VIEWS_DDL}</code></pre>
                </div>
              </div>

            </div>
          )}

          {/* TAB 5: ANALYTICAL QUERY SANDBOX */}
          {activeTab === "queries" && (
            <div className="space-y-6">
              
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <h3 className="text-base font-bold text-white flex items-center gap-1.5">
                  <Terminal className="w-5 h-5 text-amber-500" /> Interactive Financial Analytics Sandbox
                </h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Choose customizable financial analytics queries required for "Investment Compass" (Portfolio X-ray, Overlap weights, Diversification index score, AI Gemini RAG prompts contexts). Run them on simulated PG16 parameters to view explain plans and real relational outcomes.
                </p>
              </div>

              {/* Sandbox selector grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                
                {/* Query selector panel */}
                <div className="lg:col-span-4 bg-slate-900 border border-slate-850 rounded-xl p-4 space-y-3">
                  <span className="text-[10px] text-slate-500 uppercase font-mono tracking-widest block font-bold">
                    Select Database Query Pipeline
                  </span>

                  {DDL_QUERIES.map((q, qKey) => (
                    <button
                      key={qKey}
                      onClick={() => setSelectedQueryIdx(qKey)}
                      className={`w-full text-left p-3.5 rounded-lg text-xs font-semibold flex flex-col gap-1.5 transition-all border ${
                        selectedQueryIdx === qKey
                          ? "bg-amber-950/20 text-amber-300 border-amber-800"
                          : "text-slate-400 bg-slate-950/60 border-slate-850 hover:bg-slate-900 hover:text-slate-200"
                      }`}
                    >
                      <span className="block font-bold">{q.name}</span>
                      <span className="text-[11px] text-slate-405 font-light leading-relaxed block">
                        {q.purpose}
                      </span>
                    </button>
                  ))}

                  <div className="pt-3 border-t border-slate-850">
                    <button
                      id="run-sandbox-query"
                      onClick={handleRunQueries}
                      disabled={isRunningSandbox}
                      className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-3 rounded-lg flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
                    >
                      {isRunningSandbox ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" /> Query executing...
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 text-white fill-white" /> Execute SQL Query
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* SQL Code and Output Screen */}
                <div className="lg:col-span-8 space-y-4">
                  
                  {/* SQL editor layout */}
                  <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col">
                    <div className="bg-slate-950 px-4 py-2.5 border-b border-slate-850 flex items-center justify-between">
                      <span className="text-xs font-mono text-slate-300">
                        {DDL_QUERIES[selectedQueryIdx].name.toLowerCase().replace(/\s+/g, "_")}.sql
                      </span>
                      <button
                        id="copy-sandbox-sql"
                        onClick={() => handleCopy(DDL_QUERIES[selectedQueryIdx].sql, "sandbox_sql")}
                        className="text-[11px] text-slate-400 hover:text-white flex items-center gap-0.5"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copy Query
                      </button>
                    </div>
                    <div className="bg-slate-950 p-4 font-mono text-xs overflow-auto max-h-[220px] text-slate-200">
                      <pre className="whitespace-pre"><code>{DDL_QUERIES[selectedQueryIdx].sql}</code></pre>
                    </div>
                  </div>

                  {/* Sandbox Query Results frame */}
                  {isRunningSandbox ? (
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-12 text-center text-xs text-slate-500 flex flex-col items-center justify-center space-y-2 animate-pulse">
                      <Terminal className="w-6 h-6 text-emerald-500 animate-spin" />
                      <p>Scanning index ranges... Executing explain planner strategies.</p>
                    </div>
                  ) : sandboxResponse ? (
                    <div className="space-y-4">
                      
                      {/* Performance Timing metric bar */}
                      <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl flex items-center justify-between text-xs text-slate-305 font-mono">
                        <span className="flex items-center gap-1">
                          <Clock className="w-4 h-4 text-emerald-500" /> Plan Optimization Exec Time: <b>{sandboxResponse.executionTime}</b>
                        </span>
                        <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-900 px-1.5 py-0.5 rounded font-mono font-bold">
                          100.0% Index Hits
                        </span>
                      </div>

                      {/* Explain Plan details */}
                      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                        <div className="bg-slate-950 px-4 py-2 border-b border-slate-800">
                          <span className="text-[10px] font-mono text-slate-400 block uppercase">PostgreSQL Query EXPLAIN PLAN</span>
                        </div>
                        <div className="bg-slate-950 p-4 font-mono text-xs text-slate-400 overflow-auto max-h-[150px]">
                          <pre className="whitespace-pre"><code>{sandboxResponse.explainPlan}</code></pre>
                        </div>
                      </div>

                      {/* Row Outcome Grid */}
                      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                        <div className="bg-slate-950 px-4 py-3 border-b border-slate-850">
                          <span className="text-xs font-semibold text-white">Relational Row Outputs Loaded ({sandboxResponse.rows.length})</span>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="bg-slate-900 text-slate-400 font-medium font-mono text-[10px] border-b border-slate-850 uppercase">
                                {Object.keys(sandboxResponse.rows[0]).map((hObj) => (
                                  <th key={hObj} className="p-3">
                                    {hObj.replace("_", " ")}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-850 bg-slate-950/60">
                              {sandboxResponse.rows.map((rowArr, rowIdx) => (
                                <tr key={rowIdx} className="hover:bg-slate-900/40">
                                  {Object.values(rowArr).map((val: any, valIdx) => (
                                    <td key={valIdx} className="p-3 text-slate-205 font-mono">
                                      {val}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                    </div>
                  ) : (
                    <div className="bg-slate-950/65 border border-slate-800 rounded-xl p-12 text-center text-xs text-slate-500 flex flex-col items-center justify-center space-y-2">
                      <Terminal className="w-8 h-8 text-slate-800" />
                      <p>Console Idle.</p>
                      <p className="text-[10px] text-slate-650 font-light max-w-sm">
                        Click "Execute SQL Query" above to trigger a sandbox transaction run.
                      </p>
                    </div>
                  )}

                </div>

              </div>

            </div>
          )}

          {/* TAB 6: RECOVERY & TUNING STRATEGIES */}
          {activeTab === "strategies" && (
            <div className="space-y-6">
              
              {/* Grid block layouts */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Backup & Recovery Strategy */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <ShieldAlert className="w-5 h-5 text-emerald-500" />
                    <h4 className="text-xs font-bold uppercase tracking-wider font-mono text-white">
                      1. Backup & DR Strategy
                    </h4>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed font-light">
                    Enforces extreme backup levels ensuring zero market exposure disruptions. Evaluates high write transaction logs.
                  </p>
                  <div className="space-y-3 pt-2">
                    {STRATEGIES_CONTENT.backup.points.map((p, pIdx) => (
                      <div key={pIdx} className="space-y-1">
                        <span className="text-[11px] font-bold text-white block leading-snug">
                          {p.heading}
                        </span>
                        <p className="text-[11px] text-slate-400 leading-relaxed font-light">
                          {p.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Retention Strategy */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                  <div className="flex items-center gap-2 text-theme-orange">
                    <Clock className="w-5 h-5 text-theme-orange" />
                    <h4 className="text-xs font-bold uppercase tracking-wider font-mono text-white">
                      2. Historical Retention
                    </h4>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed font-light">
                    Retains massive daily NAV records and monthly holding sheets for regulatory checks while keeping disk storage slim.
                  </p>
                  <div className="space-y-3 pt-2">
                    {STRATEGIES_CONTENT.retention.points.map((p, pIdx) => (
                      <div key={pIdx} className="space-y-1">
                        <span className="text-[11px] font-bold text-white block leading-snug">
                          {p.heading}
                        </span>
                        <p className="text-[11px] text-slate-401 leading-relaxed font-light">
                          {p.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Zero Downtime migrations */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                  <div className="flex items-center gap-2 text-sky-400">
                    <GitMerge className="w-5 h-5 text-sky-400" />
                    <h4 className="text-xs font-bold uppercase tracking-wider font-mono text-white">
                      3. Blue-Green Migrations
                    </h4>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed font-light">
                    Executes schema upgrades concurrently without incurring query lockers or client downtime during market trading hours.
                  </p>
                  <div className="space-y-3 pt-2">
                    {STRATEGIES_CONTENT.migration.points.map((p, pIdx) => (
                      <div key={pIdx} className="space-y-1">
                        <span className="text-[11px] font-bold text-white block leading-snug">
                          {p.heading}
                        </span>
                        <p className="text-[11px] text-slate-401 leading-relaxed font-light">
                          {p.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

              {/* PostgreSQL tuning instructions */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="bg-slate-910 p-4 border-b border-slate-800">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-emerald-505" /> Production Bare-Metal PostgreSQL 16 Kernel Tuning Configuration (64GB RAM base)
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs bg-slate-950/40">
                    <thead>
                      <tr className="bg-slate-950 text-slate-400 font-semibold font-mono text-[10px] border-b border-slate-800 uppercase">
                        <th className="p-4">PostgreSQL parameter</th>
                        <th className="p-4">Recommended setting</th>
                        <th className="p-4">Architect rationale</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 font-mono text-[11px] bg-slate-950/70">
                      {STRATEGIES_CONTENT.tuning.configs.map((c, cIdx) => (
                        <tr key={cIdx} className="hover:bg-slate-900/20">
                          <td className="p-4 text-emerald-400 font-bold">{c.param}</td>
                          <td className="p-4 text-slate-200 font-bold">{c.recommended}</td>
                          <td className="p-4 text-slate-400 font-sans leading-relaxed">{c.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}

          {/* TAB 7: ER BLUEPRINT */}
          {activeTab === "er" && (
            <div className="space-y-6">
              
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <h3 className="text-base font-bold text-white flex items-center gap-1.5">
                  <GitMerge className="w-5 h-5 text-rose-400" /> Relational Architecture & ER Blueprint
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
                  Understand the foundational database tables relationships mapping out Investment Compass. Clear foreign key grids define the strict referential constraints enforcing database integrity.
                </p>
              </div>

              {/* Visual ER Block Grid representing relations */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
                
                {/* Block 1 */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest font-mono font-bold block border-b border-slate-800 pb-2">
                    I. AMC & Scheme Hierarchy
                  </span>
                  <div className="space-y-2 text-xs">
                    <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                      <span className="font-mono font-bold text-emerald-400 block">amc_directory</span>
                      <p className="text-[11px] text-slate-500">Parent registry of AMC asset managers.</p>
                    </div>
                    <div className="text-center text-slate-600">▲ REFERENCES (amc_id)</div>
                    <div className="p-3 bg-slate-950 rounded-lg border-2 border-emerald-500/30">
                      <span className="font-mono font-bold text-white block">mutual_fund_schemes</span>
                      <p className="text-[11px] text-slate-500">Core catalog of active fund options.</p>
                    </div>
                    <div className="text-center text-slate-600">▲ REFERENCES (scheme_id)</div>
                    <div className="p-3 bg-slate-950 rounded-lg border border-slate-805">
                      <span className="font-mono font-bold text-slate-300 block">nav_history</span>
                      <p className="text-[11px] text-slate-550">Partitioned daily stock prices values table.</p>
                    </div>
                  </div>
                </div>

                {/* Block 2 */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest font-mono font-bold block border-b border-slate-800 pb-2">
                    II. Holdings & Exposure Grid
                  </span>
                  <div className="space-y-2 text-xs">
                    <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                      <span className="font-mono font-bold text-sky-400 block">stocks</span>
                      <p className="text-[11px] text-slate-500">Registry of listed NSE/BSE securities.</p>
                    </div>
                    <div className="text-center text-slate-600">▲ REFERENCES (stock_id)</div>
                    <div className="p-3 bg-slate-950 rounded-lg border-2 border-emerald-500/30">
                      <span className="font-mono font-bold text-white block">fund_holdings</span>
                      <p className="text-[11px] text-slate-500">Maps asset percentages per fund monthly.</p>
                    </div>
                    <div className="text-center text-slate-600">▼ REFERENCES (scheme_id)</div>
                    <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                      <span className="font-mono font-bold text-emerald-400 block">mutual_fund_schemes</span>
                      <p className="text-[11px] text-slate-500">Core fund catalog registry.</p>
                    </div>
                  </div>
                </div>

                {/* Block 3 */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest font-mono font-bold block border-b border-slate-800 pb-2">
                    III. Personalization & Risk Mapping
                  </span>
                  <div className="space-y-2 text-xs">
                    <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                      <span className="font-mono font-bold text-teal-400 block">users</span>
                      <p className="text-[11px] text-slate-500">Platform login credentials & states registry.</p>
                    </div>
                    <div className="text-center text-slate-600">▲ REFERENCES (user_id)</div>
                    <div className="p-3 bg-slate-950 rounded-lg border-2 border-emerald-500/30">
                      <span className="font-mono font-bold text-white block">risk_profiles</span>
                      <p className="text-[11px] text-slate-500">Maintains assessed client risk metrics values.</p>
                    </div>
                    <div className="text-center text-slate-600">▲ REFERENCES (risk_profile_id)</div>
                    <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                      <span className="font-mono font-bold text-rose-450 block">recommendation_history</span>
                      <p className="text-[11px] text-slate-500">AI predictions & prompt details logs.</p>
                    </div>
                  </div>
                </div>

              </div>

              {/* Comprehensive textual relations map */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden p-5 space-y-4">
                <span className="text-xs font-bold text-white uppercase tracking-wider block">
                  Foundational Foreign Key Relations Map & Descriptions
                </span>
                <ul className="text-xs text-slate-401 pl-5 list-disc space-y-2 leading-relaxed">
                  <li><b className="text-white font-mono">mutual_fund_schemes &rarr; amc_directory (amc_id)</b>: Strict RESTRICT deletion constraint. Pre-empts orphan schemes if an AMC parent directory is manipulated.</li>
                  <li><b className="text-white font-mono">fund_holdings &rarr; stocks (stock_id)</b>: Integrates deep stock lookup variables. Deletions of listed stock items are restricted unless underlying holdings are purged.</li>
                  <li><b className="text-white font-mono">portfolio_snapshots &rarr; users (user_id)</b>: Cascading deletion logic. Purges all historical snapshots cleanly if a user deletes their core profile.</li>
                  <li><b className="text-white font-mono">nav_history &rarr; mutual_fund_schemes (scheme_id)</b>: Connects daily range-partitioned numbers directly to the source scheme master.</li>
                  <li><b className="text-white font-mono">fund_manager_history &rarr; mutual_fund_schemes (scheme_id)</b>: Logs start/end timestamps tracking individual portfolio responsibilities.</li>
                  <li><b className="text-white font-mono">recommendation_history &rarr; users (user_id)</b>: Preserves full execution context mapping of prompt generations and recommended items.</li>
                </ul>
              </div>

            </div>
          )}

          {/* TAB 8: FASTAPI PRODUCTION BACKEND */}
          {activeTab === "backend" && (
            <div className="space-y-6">
              
              {/* Introduction bar */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none"></div>
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] bg-emerald-500/10 text-emerald-400 font-mono tracking-widest px-2.5 py-1 rounded-full border border-emerald-500/20 font-bold uppercase">
                      FastAPI API Microservice Layer
                    </span>
                    <h3 className="text-lg font-bold text-white flex items-center gap-2 mt-1">
                      <Cpu className="w-5 h-5 text-emerald-400" /> Production Python API Architecture
                    </h3>
                    <p className="text-xs text-slate-400 max-w-3xl leading-relaxed">
                      This module connects the underlying financial ETL pipelines and PostgreSQL storage schemas to future React client-side dashboards. Browse the actual on-disk files structure, test API endpoints with our integrated REST simulator, and grab optimized deployment code configs.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <span className="text-xs text-emerald-400 font-mono">API Gateway Active on Port :8000</span>
                  </div>
                </div>
              </div>

              {/* Grid split */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                
                {/* Column A: Interactive Files browser (v-span-4) */}
                <div className="xl:col-span-5 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col h-[700px]">
                  <div className="bg-slate-900/80 px-4 py-3.5 border-b border-slate-800 flex items-center justify-between shrink-0">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Terminal className="w-4 h-4 text-emerald-400" /> Backend Files Tree Directory
                    </span>
                    <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded font-mono">11 Items</span>
                  </div>

                  {/* Split Files structure inside A */}
                  <div className="flex-1 flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-slate-800 min-h-0">
                    {/* Left Sidebar inside directory Tree */}
                    <div className="w-full md:w-48 p-3 overflow-y-auto space-y-4 pb-8 shrink-0 bg-slate-950/40">
                      <div className="space-y-1.5">
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono block px-1">
                          🗄️ database
                        </span>
                        {BACKEND_FILES.filter(f => f.category === "database").map(f => (
                          <button
                            key={f.path}
                            onClick={() => setSelectedBackendFile(f.path)}
                            className={`w-full text-left px-2 py-1.5 rounded text-xs font-mono transition-all flex items-center gap-1.5 ${
                              selectedBackendFile === f.path ? "bg-emerald-950/40 text-emerald-400 font-semibold" : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            📄 {f.name}
                          </button>
                        ))}
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono block px-1">
                          📊 models
                        </span>
                        {BACKEND_FILES.filter(f => f.category === "models").map(f => (
                          <button
                            key={f.path}
                            onClick={() => setSelectedBackendFile(f.path)}
                            className={`w-full text-left px-2 py-1.5 rounded text-xs font-mono transition-all flex items-center gap-1.5 ${
                              selectedBackendFile === f.path ? "bg-emerald-950/40 text-emerald-400 font-semibold" : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            📄 {f.name}
                          </button>
                        ))}
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono block px-1">
                          📋 schemas
                        </span>
                        {BACKEND_FILES.filter(f => f.category === "schemas").map(f => (
                          <button
                            key={f.path}
                            onClick={() => setSelectedBackendFile(f.path)}
                            className={`w-full text-left px-2 py-1.5 rounded text-xs font-mono transition-all flex items-center gap-1.5 ${
                              selectedBackendFile === f.path ? "bg-emerald-950/40 text-emerald-400 font-semibold" : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            📄 {f.name}
                          </button>
                        ))}
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono block px-1">
                          🚦 routes
                        </span>
                        {BACKEND_FILES.filter(f => f.category === "routes").map(f => (
                          <button
                            key={f.path}
                            onClick={() => setSelectedBackendFile(f.path)}
                            className={`w-full text-left px-2 py-1.5 rounded text-xs font-mono transition-all flex items-center gap-1.5 ${
                              selectedBackendFile === f.path ? "bg-emerald-950/40 text-emerald-400 font-semibold" : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            📄 {f.name}
                          </button>
                        ))}
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono block px-1">
                          ⛓️ middleware
                        </span>
                        {BACKEND_FILES.filter(f => f.category === "middleware").map(f => (
                          <button
                            key={f.path}
                            onClick={() => setSelectedBackendFile(f.path)}
                            className={`w-full text-left px-2 py-1.5 rounded text-xs font-mono transition-all flex items-center gap-1.5 ${
                              selectedBackendFile === f.path ? "bg-emerald-950/40 text-emerald-400 font-semibold" : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            📄 {f.name}
                          </button>
                        ))}
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono block px-1">
                          🧬 testing
                        </span>
                        {BACKEND_FILES.filter(f => f.category === "testing").map(f => (
                          <button
                            key={f.path}
                            onClick={() => setSelectedBackendFile(f.path)}
                            className={`w-full text-left px-2 py-1.5 rounded text-xs font-mono transition-all flex items-center gap-1.5 ${
                              selectedBackendFile === f.path ? "bg-emerald-950/40 text-emerald-400 font-semibold" : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            📄 {f.name}
                          </button>
                        ))}
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono block px-1">
                          🛠️ system config
                        </span>
                        {BACKEND_FILES.filter(f => f.category === "config").map(f => (
                          <button
                            key={f.path}
                            onClick={() => setSelectedBackendFile(f.path)}
                            className={`w-full text-left px-2 py-1.5 rounded text-xs font-mono transition-all flex items-center gap-1.5 ${
                              selectedBackendFile === f.path ? "bg-emerald-950/40 text-emerald-400 font-semibold" : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            📄 {f.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Code display inside column A */}
                    <div className="flex-1 flex flex-col p-4 bg-slate-950/80 overflow-y-auto overflow-x-hidden">
                      {BACKEND_FILES.filter(f => f.path === selectedBackendFile).map(f => (
                        <div key={f.path} className="space-y-3 flex flex-col h-full">
                          <div className="flex items-center justify-between shrink-0 bg-slate-900 border border-slate-800 p-2 rounded-lg">
                            <div>
                              <span className="text-[10px] text-emerald-500 font-mono tracking-wider font-bold block">
                                {f.path}
                              </span>
                              <span className="text-[11px] text-slate-400 block line-clamp-1 mt-0.5">
                                {f.description}
                              </span>
                            </div>
                            <button
                              onClick={() => handleCopy(f.code, f.name)}
                              className="px-2.5 py-1 text-[10px] font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded transition-all flex items-center gap-1"
                            >
                              {copiedText && copiedType === f.name ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-400" /> Copied!
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" /> Copy Code
                                </>
                              )}
                            </button>
                          </div>

                          <pre className="flex-1 p-3.5 bg-slate-950 border border-slate-850 rounded-lg text-xs leading-relaxed font-mono text-slate-300 overflow-auto whitespace-pre h-[500px]">
                            {f.code}
                          </pre>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Column B: Real endpoint request simulator (v-span-8) */}
                <div className="xl:col-span-7 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden p-6 space-y-6 h-[700px] flex flex-col">
                  <div className="border-b border-slate-800 pb-4 flex items-center justify-between shrink-0">
                    <div>
                      <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                        <Activity className="w-4 h-4 text-emerald-400 animate-pulse" /> Live API Endpoint REST Simulator
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Query parameters in real-time and review exact JSON payloads generated by our backend.
                      </p>
                    </div>
                  </div>

                  {/* Inputs splits */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 shrink-0">
                    <div className="space-y-2">
                      <label className="text-xs text-slate-400 block">Select Endpoint Router PATH</label>
                      <select
                        value={simulatedEndpoint}
                        onChange={(e) => {
                          const route = e.target.value;
                          setSimulatedEndpoint(route);
                          // trigger mock response
                          handleRunSimulatedApi(route);
                        }}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                      >
                        <option value="/api/health">GET /health (API readiness health probe)</option>
                        <option value="/api/amcs">GET /api/amcs (Asset Management Companies directory)</option>
                        <option value="/api/amcs/{id}">GET /api/amcs/&#123;id&#125; (Fetch detailed items by ID)</option>
                        <option value="/api/funds">GET /api/funds (Search mutual funds catalog)</option>
                        <option value="/api/funds/{id}/nav-history">GET /api/funds/&#123;id&#125;/nav-history (Historical daily values)</option>
                        <option value="/api/funds/{id}/holdings">GET /api/funds/&#123;id&#125;/holdings (Sectors exposure weights)</option>
                        <option value="/api/ipos">GET /api/ipos (Initial Public Offerings windows)</option>
                        <option value="/api/nfos">GET /api/nfos (New Fund Offers active lists)</option>
                        <option value="/api/sebi-updates">GET /api/sebi-updates (Regulatory compliance circulars)</option>
                      </select>
                    </div>

                    <div className="bg-slate-950 border border-slate-850 p-3 rounded-lg flex flex-col justify-center space-y-2">
                      <span className="text-[10px] text-slate-500 font-mono tracking-wider block">CONSTRUCTED REQUEST URL</span>
                      <div className="text-xs font-mono font-bold text-white break-all flex items-center justify-between">
                        <span className="text-emerald-400 truncate">
                          http://localhost:8000{simulatedEndpoint}
                          {simulatedEndpoint === "/api/amcs" && `?search=${simQuerySearch}&limit=${simQueryLimit}`}
                          {simulatedEndpoint === "/api/funds" && `?search=${simQuerySearch}&category=${simQueryCategory}&limit=${simQueryLimit}`}
                          {simulatedEndpoint === "/api/funds/{id}/nav-history" && `?limit=${simQueryLimit}`}
                          {simulatedEndpoint === "/api/funds/{id}/holdings" && `?limit=${simQueryLimit}`}
                          {simulatedEndpoint === "/api/sebi-updates" && `?impact=${simQueryImpact}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Dynamic request configuration block depending on selectedEndpoint */}
                  <div className="bg-slate-950/50 border border-slate-850 p-4 rounded-xl space-y-4 shrink-0">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-slate-400 font-bold">Query Parameters Filters</span>
                      <span className="text-[10px] text-slate-500 font-mono">FastAPI query arguments mapper</span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {/* Search param */}
                      {(simulatedEndpoint === "/api/amcs" || simulatedEndpoint === "/api/funds") && (
                        <div className="space-y-1">
                          <label className="text-[10px] text-slate-500 font-mono">search (Fuzzy text)</label>
                          <input
                            type="text"
                            value={simQuerySearch}
                            onChange={(e) => setSimQuerySearch(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1 text-xs text-slate-200"
                            placeholder="e.g. Parag"
                          />
                        </div>
                      )}

                      {/* Category param */}
                      {simulatedEndpoint === "/api/funds" && (
                        <div className="space-y-1">
                          <label className="text-[10px] text-slate-500 font-mono">category (string)</label>
                          <select
                            value={simQueryCategory}
                            onChange={(e) => setSimQueryCategory(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs text-slate-200"
                          >
                            <option value="Equity">Equity Growth</option>
                            <option value="Hybrid">Hybrid Funds</option>
                          </select>
                        </div>
                      )}

                      {/* Limit param */}
                      {(simulatedEndpoint === "/api/amcs" || simulatedEndpoint === "/api/funds" || simulatedEndpoint === "/api/funds/{id}/nav-history" || simulatedEndpoint === "/api/funds/{id}/holdings") && (
                        <div className="space-y-1">
                          <label className="text-[10px] text-slate-500 font-mono">limit (int size)</label>
                          <input
                            type="number"
                            min="1"
                            max="50"
                            value={simQueryLimit}
                            onChange={(e) => setSimQueryLimit(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1 text-xs text-slate-200"
                          />
                        </div>
                      )}

                      {/* Impact param */}
                      {simulatedEndpoint === "/api/sebi-updates" && (
                        <div className="space-y-1">
                          <label className="text-[10px] text-slate-500 font-mono">impact (HIGH/MED/LOW)</label>
                          <select
                            value={simQueryImpact}
                            onChange={(e) => setSimQueryImpact(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs text-slate-200"
                          >
                            <option value="HIGH">HIGH Compliance Impact</option>
                            <option value="MEDIUM">MEDIUM Compliance Impact</option>
                            <option value="LOW">LOW Compliance Impact</option>
                          </select>
                        </div>
                      )}

                      {/* Fallback none */}
                      {simulatedEndpoint === "/api/health" && (
                        <div className="col-span-4 p-2 text-center text-xs text-slate-500 font-mono">
                          Endpoint GET /health takes zero dynamic parameter overrides. Read-only health statuses.
                        </div>
                      )}
                      
                      {simulatedEndpoint === "/api/amcs/{id}" && (
                        <div className="col-span-4 p-2 text-center text-xs text-slate-500 font-mono">
                          Resolving UUID directory code: <span className="text-slate-300">4c81f7ba-6dd0-482a-a9f4-bc094bb814bc</span> (Parag Parikh)
                        </div>
                      )}

                      {(simulatedEndpoint === "/api/ipos" || simulatedEndpoint === "/api/nfos") && (
                        <div className="col-span-4 p-2 text-center text-xs text-slate-500 font-mono">
                          Endpoint returns chronological listings window. Supports default system sorting.
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => handleRunSimulatedApi()}
                      disabled={isSimulatingAPI}
                      className="w-full bg-emerald-600 hover:bg-emerald-500 justify-center text-white py-2 px-4 rounded-lg font-bold text-xs transition-all flex items-center gap-2 active:scale-[0.99] disabled:opacity-50"
                    >
                      {isSimulatingAPI ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" /> Calling API Server...
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" /> Trigger Simulated GET Request
                        </>
                      )}
                    </button>
                  </div>

                  {/* JSON Response frame within Column B */}
                  <div className="flex-1 min-h-0 bg-slate-950 border border-slate-850 rounded-xl overflow-hidden flex flex-col">
                    <div className="bg-slate-900/60 px-4 py-2 border-b border-slate-850 flex items-center justify-between shrink-0 text-xs text-slate-400 font-mono">
                      <div className="flex items-center gap-3">
                        <span className="text-white font-bold">API RESPONSE HEADER</span>
                        <span className="bg-emerald-950 text-emerald-400 font-semibold px-2 py-0.5 rounded text-[10px]">
                          HTTP/1.1 200 OK
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span>Latency: <b className="text-white">{simulatedLatency} ms</b></span>
                        <span className="text-slate-600">|</span>
                        <span>X-Process-Time: <b className="text-white">{simulatedLatency - 1.25 > 0 ? (simulatedLatency - 1.25).toFixed(2) : 0.85} ms</b></span>
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 font-mono text-xs text-emerald-400 bg-slate-950">
                      {isSimulatingAPI ? (
                        <div className="h-full flex items-center justify-center text-slate-500">
                          <div className="text-center space-y-2">
                            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-emerald-400" />
                            <span>Reading database index partitions...</span>
                          </div>
                        </div>
                      ) : simulatedApiResponse ? (
                        <pre className="whitespace-pre-wrap word-break-all text-slate-300">
                          {JSON.stringify(simulatedApiResponse, null, 2)}
                        </pre>
                      ) : (
                        <div className="h-full flex items-center justify-center text-slate-500">
                          Click 'Trigger Simulated GET Request' above to call endpoints.
                        </div>
                      )}
                    </div>
                  </div>
                </div>

              </div>

            </div>
          )}

        </main>
      </div>

      {/* Footer System Status */}
      <footer className="border-t border-slate-800 bg-slate-900 text-slate-400 p-4 shrink-0 text-xs flex flex-col md:flex-row items-center justify-between gap-2.5">
        <span>
          © 2026 <b>Investment Compass Database System Corp</b>. Registered with SEBI compliance standards parameters.
        </span>
        <div className="flex items-center gap-4">
          <span className="text-[11px] text-slate-500 flex items-center gap-1">
            <Info className="w-3.5 h-3.5 text-emerald-500" /> Complete 32 Tables DDL compiles cleanly with zero unresolved constraints.
          </span>
        </div>
      </footer>
    </div>
  );
}
