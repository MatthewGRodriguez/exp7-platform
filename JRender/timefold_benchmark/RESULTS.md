# Real Timefold vs frozen Exp7 v17 benchmark

Generated from raw.jsonl and shipping400.jsonl. Every group n=10. Objective lower lexicographically is better. p95 is empirical nearest-rank with10samples, therefore group maximum, not a confidence bound. See METHODOLOGY.md for qualification.

| Dataset | Budget ms | Variant | Valid full | Invalid full / incomplete | Median / p95 solve ms | Median feasible objective |
|---|---:|---|---:|---:|---:|---|
| generated24 | 100 | matched-wall | 0/10 | 0 / 10 | 100.2 / 100.8 | None |
| generated24 | 100 | shipping | 0/10 | 0 / 10 | 100.3 / 108.9 | None |
| generated24 | 100 | timefold | 0/10 | 10 / 0 | 101.6 / 102.6 | None |
| generated24 | 400 | shipping | 0/10 | 0 / 10 | 400.4 / 400.7 | None |
| generated24 | 400 | timefold | 0/10 | 10 / 0 | 402.4 / 413.9 | None |
| generated24 | 500 | matched-wall | 0/10 | 0 / 10 | 500.2 / 500.5 | None |
| generated24 | 500 | shipping | 0/10 | 0 / 10 | 500.3 / 501.3 | None |
| generated24 | 500 | timefold | 0/10 | 10 / 0 | 501.7 / 504.4 | None |
| generated24 | 2000 | matched-wall | 0/10 | 0 / 10 | 2000.4 / 2000.5 | None |
| generated24 | 2000 | shipping | 0/10 | 0 / 10 | 2000.5 / 2003.7 | None |
| generated24 | 2000 | timefold | 0/10 | 10 / 0 | 2002.0 / 2004.1 | None |
| generated24-replan | 400 | matched-wall | 0/10 | 0 / 10 | 400.3 / 400.5 | None |
| generated24-replan | 400 | shipping | 0/10 | 0 / 10 | 400.3 / 400.5 | None |
| generated24-replan | 400 | timefold | 9/10 | 1 / 0 | 401.8 / 404.3 | [10, 4, 18, 16230] |
| generated24-replan | 2000 | matched-wall | 0/10 | 0 / 10 | 2000.3 / 2000.6 | None |
| generated24-replan | 2000 | shipping | 0/10 | 0 / 10 | 2000.4 / 2000.5 | None |
| generated24-replan | 2000 | timefold | 9/10 | 1 / 0 | 2001.3 / 2002.0 | [9, 3, 21, 16560] |
| generated48 | 100 | matched-wall | 0/10 | 0 / 10 | 100.7 / 101.0 | None |
| generated48 | 100 | shipping | 0/10 | 0 / 10 | 101.1 / 101.8 | None |
| generated48 | 100 | timefold | 0/10 | 10 / 0 | 103.3 / 104.0 | None |
| generated48 | 400 | shipping | 0/10 | 0 / 10 | 400.6 / 401.4 | None |
| generated48 | 400 | timefold | 0/10 | 10 / 0 | 403.5 / 404.6 | None |
| generated48 | 500 | matched-wall | 0/10 | 0 / 10 | 500.5 / 501.3 | None |
| generated48 | 500 | shipping | 0/10 | 0 / 10 | 500.7 / 502.5 | None |
| generated48 | 500 | timefold | 0/10 | 10 / 0 | 503.4 / 508.1 | None |
| generated48 | 2000 | matched-wall | 10/10 | 0 / 0 | 2000.6 / 2000.9 | [11, 5, 0, 0] |
| generated48 | 2000 | shipping | 10/10 | 0 / 0 | 2000.4 / 2001.0 | [11, 5, 0, 0] |
| generated48 | 2000 | timefold | 0/10 | 10 / 0 | 2004.3 / 2007.1 | None |
| generated48-replan | 400 | matched-wall | 0/10 | 0 / 10 | 400.7 / 401.5 | None |
| generated48-replan | 400 | shipping | 0/10 | 0 / 10 | 400.7 / 401.2 | None |
| generated48-replan | 400 | timefold | 10/10 | 0 / 0 | 403.8 / 404.8 | [26, 6, 32, 35700] |
| generated48-replan | 2000 | matched-wall | 10/10 | 0 / 0 | 2000.5 / 2000.9 | [10, 5, 43, 40140] |
| generated48-replan | 2000 | shipping | 10/10 | 0 / 0 | 2000.5 / 2001.4 | [10, 5, 43, 40140] |
| generated48-replan | 2000 | timefold | 10/10 | 0 / 0 | 2003.5 / 2004.4 | [16, 5, 39, 33930] |
| real13 | 100 | matched-wall | 10/10 | 0 / 0 | 100.1 / 100.8 | [13, 0, 0, 0] |
| real13 | 100 | shipping | 10/10 | 0 / 0 | 100.2 / 100.9 | [13, 0, 0, 0] |
| real13 | 100 | timefold | 10/10 | 0 / 0 | 101.3 / 102.6 | [13, 0, 0, 0] |
| real13 | 400 | shipping | 10/10 | 0 / 0 | 400.4 / 401.1 | [13, 0, 0, 0] |
| real13 | 400 | timefold | 10/10 | 0 / 0 | 401.6 / 403.1 | [13, 0, 0, 0] |
| real13 | 500 | matched-wall | 10/10 | 0 / 0 | 500.1 / 501.0 | [13, 0, 0, 0] |
| real13 | 500 | shipping | 10/10 | 0 / 0 | 431.9 / 446.7 | [13, 0, 0, 0] |
| real13 | 500 | timefold | 10/10 | 0 / 0 | 501.4 / 506.9 | [13, 0, 0, 0] |
| real13 | 2000 | matched-wall | 10/10 | 0 / 0 | 2000.7 / 2001.2 | [13, 0, 0, 0] |
| real13 | 2000 | shipping | 10/10 | 0 / 0 | 449.6 / 465.6 | [13, 0, 0, 0] |
| real13 | 2000 | timefold | 10/10 | 0 / 0 | 2001.9 / 2004.8 | [13, 0, 0, 0] |
| real13-replan | 100 | matched-wall | 10/10 | 0 / 0 | 100.2 / 101.1 | [13, 0, 0, 0] |
| real13-replan | 100 | shipping | 10/10 | 0 / 0 | 100.6 / 101.0 | [13, 0, 0, 0] |
| real13-replan | 100 | timefold | 10/10 | 0 / 0 | 101.6 / 103.4 | [13, 0, 0, 0] |
| real13-replan | 400 | shipping | 10/10 | 0 / 0 | 400.1 / 400.9 | [13, 0, 0, 0] |
| real13-replan | 400 | timefold | 10/10 | 0 / 0 | 402.4 / 404.5 | [13, 0, 0, 0] |
| real13-replan | 500 | matched-wall | 10/10 | 0 / 0 | 500.5 / 505.7 | [13, 0, 0, 0] |
| real13-replan | 500 | shipping | 10/10 | 0 / 0 | 448.0 / 484.8 | [13, 0, 0, 0] |
| real13-replan | 500 | timefold | 10/10 | 0 / 0 | 502.4 / 507.5 | [13, 0, 0, 0] |
| real13-replan | 2000 | matched-wall | 10/10 | 0 / 0 | 2000.2 / 2001.2 | [13, 0, 0, 0] |
| real13-replan | 2000 | shipping | 10/10 | 0 / 0 | 451.3 / 512.5 | [13, 0, 0, 0] |
| real13-replan | 2000 | timefold | 10/10 | 0 / 0 | 2002.1 / 2004.0 | [13, 0, 0, 0] |
