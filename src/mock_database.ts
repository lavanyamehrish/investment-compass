export interface Fund {
  id: number;
  scheme_code: string;
  scheme_name: string;
  category: string;
  isin_growth: string;
  benchmark: string;
  expense_ratio: number;
  aum_crores: number;
  three_year_cagr: number;
  sharpe_ratio: number;
  beta: number;
}

export interface Holding {
  id: number;
  company_name: string;
  security_isin: string;
  exchange_ticker: string;
  weight_percentage: number;
  sectors_classification: string;
  quantity_held: number;
  market_value_crores: number;
}

export interface SebiCircular {
  id: number;
  circular_id: string;
  publish_date: string;
  title: string;
  category: string;
  extracted_summary: string;
  regulatory_impact_level: "Low" | "Medium" | "High" | "Critical";
  compliance_deadline: string;
}

export interface IpoItem {
  id: number;
  company_name: string;
  symbol: string;
  issue_size_crores: number;
  price_band: string;
  open_date: string;
  close_date: string;
  listing_date: string;
  subscription_times: number;
  gmp_approx: number;
  status: "Upcoming" | "Active" | "Closed" | "Listed";
}

export interface AmcItem {
  id: number;
  amc_code: string;
  name: string;
  total_aum_crores: number;
  market_share: number;
  fund_count: number;
  compliance_score: number; // out of 100
}

export const MOCK_AMCS: AmcItem[] = [
  { id: 1, amc_code: "SBIMF", name: "SBI Mutual Fund", total_aum_crores: 840500, market_share: 16.4, fund_count: 64, compliance_score: 98 },
  { id: 2, amc_code: "HDFCMF", name: "HDFC Mutual Fund", total_aum_crores: 610300, market_share: 11.9, fund_count: 58, compliance_score: 96 },
  { id: 3, amc_code: "ICICIPRU", name: "ICICI Prudential Mutual Fund", total_aum_crores: 585100, market_share: 11.4, fund_count: 61, compliance_score: 95 },
  { id: 4, amc_code: "NIPPON_IND", name: "Nippon India Mutual Fund", total_aum_crores: 432100, market_share: 8.4, fund_count: 49, compliance_score: 92 },
  { id: 5, amc_code: "PPFASMF", name: "PPFAS Mutual Fund (Parag Parikh)", total_aum_crores: 62400, market_share: 1.2, fund_count: 5, compliance_score: 100 },
];

export const MOCK_FUNDS: Fund[] = [
  {
    id: 1,
    scheme_code: "119598",
    scheme_name: "Parag Parikh Flexi Cap Fund - Direct Growth",
    category: "Equity - Flexi Cap",
    isin_growth: "INF200K01018",
    benchmark: "Nifty 500 TRI",
    expense_ratio: 0.58,
    aum_crores: 58450,
    three_year_cagr: 22.45,
    sharpe_ratio: 1.62,
    beta: 0.72
  },
  {
    id: 2,
    scheme_code: "120340",
    scheme_name: "HDFC Top 100 Fund - Direct Growth",
    category: "Equity - Large Cap",
    isin_growth: "INF179K01235",
    benchmark: "Nifty 100 TRI",
    expense_ratio: 0.65,
    aum_crores: 34120,
    three_year_cagr: 17.85,
    sharpe_ratio: 1.25,
    beta: 0.95
  },
  {
    id: 3,
    scheme_code: "118240",
    scheme_name: "SBI Bluechip Fund - Direct Growth",
    category: "Equity - Large Cap",
    isin_growth: "INF200K01042",
    benchmark: "Nifty 50 TRI",
    expense_ratio: 0.72,
    aum_crores: 45200,
    three_year_cagr: 16.12,
    sharpe_ratio: 1.15,
    beta: 0.92
  },
  {
    id: 4,
    scheme_code: "125603",
    scheme_name: "ICICI Prudential Bluechip Fund - Growth",
    category: "Equity - Large Cap",
    isin_growth: "INF109K01150",
    benchmark: "Nifty 50 TRI",
    expense_ratio: 0.61,
    aum_crores: 51200,
    three_year_cagr: 18.20,
    sharpe_ratio: 1.35,
    beta: 0.89
  },
  {
    id: 5,
    scheme_code: "135245",
    scheme_name: "Nippon India Small Cap Fund - Growth",
    category: "Equity - Small Cap",
    isin_growth: "INF204K01248",
    benchmark: "Nifty Smallcap 250 TRI",
    expense_ratio: 0.75,
    aum_crores: 49800,
    three_year_cagr: 31.40,
    sharpe_ratio: 2.10,
    beta: 1.05
  }
];

export const MOCK_HOLDINGS_PPFAS: Holding[] = [
  { id: 1, company_name: "HDFC Bank Ltd", security_isin: "INE040A01034", exchange_ticker: "HDFCBANK", weight_percentage: 9.45, sectors_classification: "Financial Services", quantity_held: 34500000, market_value_crores: 5523.50 },
  { id: 2, company_name: "Reliance Industries Ltd", security_isin: "INE002A01018", exchange_ticker: "RELIANCE", weight_percentage: 8.80, sectors_classification: "Oil, Gas & Fuels", quantity_held: 18400000, market_value_crores: 5143.60 },
  { id: 3, company_name: "Infosys Ltd", security_isin: "INE009A01021", exchange_ticker: "INFY", weight_percentage: 6.12, sectors_classification: "Information Technology", quantity_held: 21500000, market_value_crores: 3577.10 },
  { id: 4, company_name: "ICICI Bank Ltd", security_isin: "INE090A01021", exchange_ticker: "ICICIBANK", weight_percentage: 5.95, sectors_classification: "Financial Services", quantity_held: 31000000, market_value_crores: 3477.70 },
  { id: 5, company_name: "Tata Consultancy Services Ltd", security_isin: "INE467B01029", exchange_ticker: "TCS", weight_percentage: 4.30, sectors_classification: "Information Technology", quantity_held: 5400000, market_value_crores: 2513.35 },
  { id: 6, company_name: "Larsen & Toubro Ltd", security_isin: "INE018A01030", exchange_ticker: "LT", weight_percentage: 3.85, sectors_classification: "Construction & Infrastructure", quantity_held: 11000000, market_value_crores: 2250.32 },
  { id: 7, company_name: "State Bank of India", security_isin: "INE062A01020", exchange_ticker: "SBIN", weight_percentage: 3.20, sectors_classification: "Financial Services", quantity_held: 22000000, market_value_crores: 1870.40 },
  { id: 8, company_name: "ITC Ltd", security_isin: "INE154A01025", exchange_ticker: "ITC", weight_percentage: 2.90, sectors_classification: "Consumer FMCG", quantity_held: 33000000, market_value_crores: 1695.80 },
  { id: 9, company_name: "Axis Bank Ltd", security_isin: "INE238A01034", exchange_ticker: "AXISBANK", weight_percentage: 2.65, sectors_classification: "Financial Services", quantity_held: 12500000, market_value_crores: 1549.40 },
  { id: 10, company_name: "Asian Paints Ltd", security_isin: "INE021A01026", exchange_ticker: "ASIANPAINT", weight_percentage: 1.80, sectors_classification: "Consumer Discretionary", quantity_held: 3800000, market_value_crores: 1052.10 }
];

export const MOCK_HOLDINGS_HDFC100: Holding[] = [
  { id: 1, company_name: "ICICI Bank Ltd", security_isin: "INE090A01021", exchange_ticker: "ICICIBANK", weight_percentage: 9.15, sectors_classification: "Financial Services", quantity_held: 28000000, market_value_crores: 3121.90 },
  { id: 2, company_name: "HDFC Bank Ltd", security_isin: "INE040A01034", exchange_ticker: "HDFCBANK", weight_percentage: 8.62, sectors_classification: "Financial Services", quantity_held: 19000000, market_value_crores: 2941.10 },
  { id: 3, company_name: "Reliance Industries Ltd", security_isin: "INE002A01018", exchange_ticker: "RELIANCE", weight_percentage: 8.12, sectors_classification: "Oil, Gas & Fuels", quantity_held: 11000000, market_value_crores: 2770.50 },
  { id: 4, company_name: "Larsen & Toubro Ltd", security_isin: "INE018A01030", exchange_ticker: "LT", weight_percentage: 5.45, sectors_classification: "Construction & Infrastructure", quantity_held: 5100000, market_value_crores: 1859.50 },
  { id: 5, company_name: "Infosys Ltd", security_isin: "INE009A01021", exchange_ticker: "INFY", weight_percentage: 5.12, sectors_classification: "Information Technology", quantity_held: 10500000, market_value_crores: 1746.90 },
  { id: 6, company_name: "State Bank of India", security_isin: "INE062A01020", exchange_ticker: "SBIN", weight_percentage: 4.88, sectors_classification: "Financial Services", quantity_held: 19500000, market_value_crores: 1664.00 },
  { id: 7, company_name: "ITC Ltd", security_isin: "INE154A01025", exchange_ticker: "ITC", weight_percentage: 4.25, sectors_classification: "Consumer FMCG", quantity_held: 31000000, market_value_crores: 1449.60 },
  { id: 8, company_name: "Axis Bank Ltd", security_isin: "INE238A01034", exchange_ticker: "AXISBANK", weight_percentage: 4.10, sectors_classification: "Financial Services", quantity_held: 13500000, market_value_crores: 1398.10 },
  { id: 9, company_name: "NTPC Ltd", security_isin: "INE733E01010", exchange_ticker: "NTPC", weight_percentage: 3.12, sectors_classification: "Power Generation", quantity_held: 28000000, market_value_crores: 1064.20 },
  { id: 10, company_name: "Bharti Airtel Ltd", security_isin: "INE397D01024", exchange_ticker: "BHARTIARTL", weight_percentage: 2.95, sectors_classification: "Telecommunication", quantity_held: 8400000, market_value_crores: 1006.20 }
];

export const MOCK_SEBI_CIRCULARS: SebiCircular[] = [
  {
    id: 1,
    circular_id: "SEBI/HO/IMD/IMD-I/DOF1/P/2026/054",
    publish_date: "2026-06-06",
    title: "Categorization and Rationalization of Mutual Fund Schemes: Flexibility in Allocation rules for Mid-cap and Small-cap classifications.",
    category: "Mutual Funds",
    extracted_summary: "Provides dynamic flexibility of +/- 5% in asset limits for funds undergoing severe inflows, checking overlap anomalies to preserve index fidelity.",
    regulatory_impact_level: "High",
    compliance_deadline: "2026-08-05"
  },
  {
    id: 2,
    circular_id: "SEBI/HO/CFD/CMD1/CIR/P/2026/028",
    publish_date: "2026-06-03",
    title: "Amendments in Disclosure Norms and Insider Trading Protections during Pre-IPO and IPO book-building timelines.",
    category: "Corporations",
    extracted_summary: "Mandates lock-in tracking for key promoters to reduce post-listing volatility. Strictly audits Grey Market Premium allocations to detect promoter collusion.",
    regulatory_impact_level: "Medium",
    compliance_deadline: "2026-09-01"
  },
  {
    id: 3,
    circular_id: "SEBI/HO/IMD/IMD-II/P/2026/112",
    publish_date: "2026-05-31",
    title: "Quarterly disclosures of Assets Under Management (AUM) and Expense ratios per Scheme on AMC Portal platforms.",
    category: "Mutual Funds",
    extracted_summary: "Establishes compliance checks on assets changes greater than 30% per quarter. Suspicious anomalies must be evaluated by external trustees.",
    regulatory_impact_level: "Critical",
    compliance_deadline: "2026-06-30"
  },
  {
    id: 4,
    circular_id: "SEBI/HO/MRD/MRD-I/P/2026/015",
    publish_date: "2026-05-15",
    title: "Review of Risk Management Framework for Clearing Corporations, Exchange Colocation, and Algorithmic Trading Pools.",
    category: "Stock Exchanges",
    extracted_summary: "Tightens circuit breaker calculations for collocated systems, reinforcing latency logs tracking to detect unfair matching advantages.",
    regulatory_impact_level: "High",
    compliance_deadline: "2026-07-15"
  }
];

export const MOCK_IPOS: IpoItem[] = [
  { id: 1, company_name: "Acme Fintech Solutions India Ltd", symbol: "ACMEFIN", issue_size_crores: 1850.00, price_band: "₹720 - ₹765", open_date: "2026-06-06", close_date: "2026-06-09", listing_date: "2026-06-16", subscription_times: 3.45, gmp_approx: 145.00, status: "Active" },
  { id: 2, company_name: "Bharat Renewable Energy Ltd", symbol: "BRECL", issue_size_crores: 4200.00, price_band: "₹240 - ₹255", open_date: "2026-06-18", close_date: "2026-06-21", listing_date: "2026-06-29", subscription_times: 0.00, gmp_approx: 85.00, status: "Upcoming" },
  { id: 3, company_name: "Tata Consumer Products Logistics Ltd", symbol: "TCPL", issue_size_crores: 3100.00, price_band: "₹510 - ₹540", open_date: "2026-05-25", close_date: "2026-05-28", listing_date: "2026-06-05", subscription_times: 68.40, gmp_approx: 230.00, status: "Listed" }
];

export const MOCK_NFOS = [
  { amc_name: "SBI Mutual Fund", scheme_name: "SBI Manufacturing Momentum Fund - NFO", category: "Equity - Sectoral", open_date: "2026-06-05", close_date: "2026-06-19", min_subscription: "₹5,000" },
  { amc_name: "HDFC Mutual Fund", scheme_name: "HDFC Silver ETF Fund of Fund", category: "Commodities - Silver FoF", open_date: "2026-06-10", close_date: "2026-06-24", min_subscription: "₹100" }
];

export interface OverlapResult {
  overlap_percentage: number;
  overlapping_securities: Array<{
    company_name: string;
    security_isin: string;
    weight_fund1: number;
    weight_fund2: number;
    overlap_contribution: number;
  }>;
  total_securities_fund1: number;
  total_securities_fund2: number;
}

export function calculatePortfolioOverlap(fund1Holdings: Holding[], fund2Holdings: Holding[]): OverlapResult {
  const overlap_securities: Array<{
    company_name: string;
    security_isin: string;
    weight_fund1: number;
    weight_fund2: number;
    overlap_contribution: number;
  }> = [];

  let overlap_percentage = 0;

  fund1Holdings.forEach(h1 => {
    const h2 = fund2Holdings.find(item => item.security_isin === h1.security_isin);
    if (h2) {
      const overlap_contribution = Math.min(h1.weight_percentage, h2.weight_percentage);
      overlap_percentage += overlap_contribution;
      overlap_securities.push({
        company_name: h1.company_name,
        security_isin: h1.security_isin,
        weight_fund1: h1.weight_percentage,
        weight_fund2: h2.weight_percentage,
        overlap_contribution
      });
    }
  });

  return {
    overlap_percentage: parseFloat(overlap_percentage.toFixed(2)),
    overlapping_securities: overlap_securities.sort((a,b) => b.overlap_contribution - a.overlap_contribution),
    total_securities_fund1: fund1Holdings.length,
    total_securities_fund2: fund2Holdings.length
  };
}
