# backend/middleware/logging.py
import time
import logging
from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware

logger = logging.getLogger("InvestmentCompass.API")

class PerformanceLoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        """
        Intercepts every incoming HTTP request, records start-time,
        evaluates response latency, and outputs structural status metrics.
        """
        start_time = time.time()
        
        # Log request ingestion
        method = request.method
        url = request.url.path
        query_params = request.url.query
        
        response = await call_next(request)
        
        process_time = (time.time() - start_time) * 1000.0
        status_code = response.status_code
        
        # Track and alert slow API executions (threshold: 300 ms)
        log_msg = f"{method} {url} [{status_code}] - {process_time:.2f}ms"
        if query_params:
            log_msg += f" Params: ?{query_params}"
            
        if process_time > 300.0:
            logger.warning(f"⚠️ SLOW ENDPOINT DETECTED: {log_msg}")
        else:
            logger.info(log_msg)
            
        # Append process headers response for client-side timing checks
        response.headers["X-Process-Time-Ms"] = f"{process_time:.2f}"
        
        return response
