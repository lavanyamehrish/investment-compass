# etl/schedulers/cron_config.py
"""
Indian Financial Markets ETL Cron Configuration Template
Guarantees execution timings alignment with IST (Indian Standard Time).
Time translation rule: IST is UTC + 5:30

To install these tasks, execute:
$ crontab -e

Reference Environment variables must be loaded contextually.
"""

CRONTAB_TEMPLATE = """
# =========================================================================
# SYSTEM ENVIRONMENT DEFINITIONS
# =========================================================================
SHELL=/bin/bash
PATH=/usr/local/bin:/usr/bin:/bin
MAILTO=data-ops-alerts@yourcompany.in
ENV=production
LOG_LEVEL=INFO

# =========================================================================
# INDIAN STANDARD TIME (IST) CRON TRIGGERS
# =========================================================================

# 1. Daily Mutual Fund NAV Ingestion - Trigger at 9:00 PM IST (15:30 UTC)
# AMFI publishes daily NAV values incrementally after 8:00 PM IST.
30 15 * * * /usr/bin/python /app/etl/main.py --job daily-nav >> /app/etl/logs/daily-nav.log 2>&1

# 2. Daily IPO & NFO listings scan - Trigger at 8:00 AM IST (02:30 UTC)
# Captures new announcements before markets open.
30 02 * * * /usr/bin/python /app/etl/main.py --job ipo-nfo-scan >> /app/etl/logs/ipo-nfo.log 2>&1

# 3. Weekly SEBI Circular Scraper - Trigger every Saturday at 12:00 PM IST (06:30 UTC)
# Audits changes introduced by regulators over the work week.
00 06 * * 6 /usr/bin/python /app/etl/main.py --job sebi-rules >> /app/etl/logs/sebi-rules.log 2>&1

# 4. Monthly Fund Holdings Synchronization - Trigger on the 10th of every month at 4:30 AM IST (23:00 UTC of 9th)
# CAMS / KFintech and AMCs release previous month portfolios by 10th.
00 23 9 * * /usr/bin/python /app/etl/main.py --job monthly-portfolio >> /app/etl/logs/holdings.log 2>&1

# 5. Monthly AMC AUM Reporting - Trigger on the 12th of every month at 9:30 AM IST (04:00 UTC)
# Adjusts AAUM data metrics.
30 04 12 * * /usr/bin/python /app/etl/main.py --job monthly-aum >> /app/etl/logs/aum.log 2>&1

# =========================================================================
# PIPELINE STATUS AND HEALTH TELEMETRY CHECK
# =========================================================================
# Runs every hour at minute 0 to trigger heartbeat updates
0 * * * * /usr/bin/python /app/etl/main.py --job heartbeat >> /app/etl/logs/scheduler-heartbeat.log 2>&1
"""

def print_crontab():
    print(CRONTAB_TEMPLATE)

if __name__ == "__main__":
    print_crontab()
