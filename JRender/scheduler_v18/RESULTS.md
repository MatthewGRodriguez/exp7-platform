# Actual matched benchmark results

Measured 1040; discarded warmups 48. Same M3, actual Timefold2.8.0, four unchanged-objective variants. Full details/raw JSON retained.

Quality is the upper-central observed lex tuple; only complete neutral-valid outputs count. p95 is nearest-rank from10samples, therefore the maximum at this sample size.

| Instance | Budget | Solver | Feasible | Lex score | Median solve ms | p95 ms | Median first feasible ms |
|---|---:|---|---:|---|---:|---:|---:|
|generated24|100|timefold-original-LA|0/10|None|101.11|102.46|—|
|generated24|100|timefold-tabu-joint|0/10|None|101.27|101.78|—|
|generated24|100|v17|0/10|None|100.28|100.45|—|
|generated24|100|v18|10/10|[6, 4, 0, 0]|100.06|100.10|2.91|
|generated24|400|timefold-original-LA|0/10|None|401.26|404.15|—|
|generated24|400|timefold-tabu-joint|0/10|None|400.98|402.54|—|
|generated24|400|v17|0/10|None|400.40|400.52|—|
|generated24|400|v18|10/10|[6, 4, 0, 0]|400.10|400.76|3.24|
|generated24|500|timefold-original-LA|0/10|None|501.46|503.21|—|
|generated24|500|timefold-tabu-joint|0/10|None|501.17|501.35|—|
|generated24|500|v17|0/10|None|500.50|500.68|—|
|generated24|500|v18|10/10|[6, 4, 0, 0]|500.11|500.32|2.61|
|generated24|2000|timefold-original-LA|0/10|None|2001.54|2003.39|—|
|generated24|2000|timefold-tabu-joint|0/10|None|2001.21|2001.65|—|
|generated24|2000|v17|0/10|None|2000.32|2000.57|—|
|generated24|2000|v18|10/10|[6, 4, 0, 0]|1219.06|1253.72|2.41|
|generated24-replan|100|timefold-original-LA|7/10|[13, 3, 23, 17550]|101.08|102.09|15.82|
|generated24-replan|100|timefold-tabu-joint|10/10|[13, 3, 7, 7680]|101.29|101.98|8.37|
|generated24-replan|100|v17|0/10|None|100.28|100.74|—|
|generated24-replan|100|v18|10/10|[12, 4, 12, 13980]|100.11|100.22|2.15|
|generated24-replan|400|timefold-original-LA|8/10|[10, 3, 19, 16560]|401.14|401.97|21.42|
|generated24-replan|400|timefold-tabu-joint|10/10|[11, 4, 13, 6540]|401.00|402.56|8.25|
|generated24-replan|400|v17|0/10|None|400.16|400.52|—|
|generated24-replan|400|v18|10/10|[9, 4, 15, 17280]|400.11|400.52|2.09|
|generated24-replan|500|timefold-original-LA|8/10|[9, 4, 20, 13500]|501.19|501.65|21.73|
|generated24-replan|500|timefold-tabu-joint|10/10|[11, 4, 12, 9270]|500.79|501.44|7.92|
|generated24-replan|500|v17|0/10|None|500.41|501.77|—|
|generated24-replan|500|v18|10/10|[9, 4, 15, 17280]|500.11|501.35|1.89|
|generated24-replan|2000|timefold-original-LA|9/10|[7, 4, 21, 19290]|2001.06|2001.69|28.00|
|generated24-replan|2000|timefold-tabu-joint|10/10|[10, 4, 14, 10050]|2001.33|2002.63|8.27|
|generated24-replan|2000|v17|0/10|None|2000.22|2000.65|—|
|generated24-replan|2000|v18|10/10|[7, 4, 16, 18840]|1800.88|1837.53|2.04|
|generated48|100|timefold-original-LA|0/10|None|102.35|103.73|—|
|generated48|100|timefold-tabu-joint|0/10|None|103.04|103.64|—|
|generated48|100|v17|0/10|None|100.45|101.34|—|
|generated48|100|v18|10/10|[10, 5, 0, 0]|100.14|100.25|11.26|
|generated48|400|timefold-original-LA|0/10|None|402.69|403.92|—|
|generated48|400|timefold-tabu-joint|0/10|None|402.54|403.51|—|
|generated48|400|v17|0/10|None|400.81|401.13|—|
|generated48|400|v18|10/10|[10, 5, 0, 0]|400.21|400.25|9.45|
|generated48|500|timefold-original-LA|0/10|None|502.49|503.10|—|
|generated48|500|timefold-tabu-joint|0/10|None|502.40|502.98|—|
|generated48|500|v17|0/10|None|500.62|501.25|—|
|generated48|500|v18|10/10|[10, 5, 0, 0]|500.11|501.29|8.04|
|generated48|2000|timefold-original-LA|0/10|None|2002.37|2006.09|—|
|generated48|2000|timefold-tabu-joint|0/10|None|2002.72|2006.00|—|
|generated48|2000|v17|10/10|[11, 5, 0, 0]|2000.44|2002.15|683.22|
|generated48|2000|v18|10/10|[10, 5, 0, 0]|1092.43|1111.01|8.17|
|generated48-replan|100|timefold-original-LA|10/10|[32, 6, 34, 45360]|103.05|104.35|6.30|
|generated48-replan|100|timefold-tabu-joint|10/10|[28, 5, 12, 10290]|103.03|104.25|6.21|
|generated48-replan|100|v17|0/10|None|100.40|101.38|—|
|generated48-replan|100|v18|10/10|[10, 5, 32, 44040]|100.19|100.69|0.14|
|generated48-replan|400|timefold-original-LA|10/10|[25, 4, 44, 45630]|402.94|410.76|6.13|
|generated48-replan|400|timefold-tabu-joint|10/10|[23, 6, 17, 17310]|402.70|403.74|5.75|
|generated48-replan|400|v17|0/10|None|400.99|401.35|—|
|generated48-replan|400|v18|10/10|[10, 5, 32, 44040]|400.19|400.62|0.13|
|generated48-replan|500|timefold-original-LA|10/10|[24, 4, 35, 36060]|502.74|503.40|5.80|
|generated48-replan|500|timefold-tabu-joint|10/10|[22, 6, 20, 25350]|502.69|503.74|5.82|
|generated48-replan|500|v17|0/10|None|500.47|501.27|—|
|generated48-replan|500|v18|10/10|[10, 5, 32, 44040]|500.14|501.08|0.13|
|generated48-replan|2000|timefold-original-LA|10/10|[16, 5, 39, 36990]|2003.11|2005.19|6.45|
|generated48-replan|2000|timefold-tabu-joint|10/10|[19, 6, 23, 19230]|2002.83|2003.86|5.97|
|generated48-replan|2000|v17|10/10|[10, 5, 43, 40140]|2000.27|2001.03|654.95|
|generated48-replan|2000|v18|10/10|[10, 5, 32, 44040]|1796.94|1815.85|0.13|
|heldout-30-202611071|400|timefold-original-LA|0/10|None|401.30|403.03|—|
|heldout-30-202611071|400|timefold-tabu-joint|0/10|None|401.29|402.05|—|
|heldout-30-202611071|400|v17|0/10|None|401.31|402.66|—|
|heldout-30-202611071|400|v18|10/10|[17, 5, 0, 0]|400.16|400.62|4.29|
|heldout-60-202611072|400|timefold-original-LA|0/10|None|403.64|404.39|—|
|heldout-60-202611072|400|timefold-tabu-joint|0/10|None|403.40|403.98|—|
|heldout-60-202611072|400|v17|0/10|None|400.49|401.71|—|
|heldout-60-202611072|400|v18|10/10|[24, 9, 0, 0]|400.35|400.94|12.28|
|real13|100|timefold-original-LA|10/10|[13, 0, 0, 0]|101.08|101.49|3.75|
|real13|100|timefold-tabu-joint|10/10|[13, 0, 0, 0]|100.98|101.49|4.00|
|real13|100|v17|10/10|[13, 0, 0, 0]|100.32|101.29|0.26|
|real13|100|v18|10/10|[13, 0, 0, 0]|0.59|1.23|0.39|
|real13|400|timefold-original-LA|10/10|[13, 0, 0, 0]|401.08|402.22|3.56|
|real13|400|timefold-tabu-joint|10/10|[13, 0, 0, 0]|400.79|405.18|3.69|
|real13|400|v17|10/10|[13, 0, 0, 0]|400.08|400.99|0.24|
|real13|400|v18|10/10|[13, 0, 0, 0]|1.04|2.07|0.67|
|real13|500|timefold-original-LA|10/10|[13, 0, 0, 0]|501.10|502.25|4.10|
|real13|500|timefold-tabu-joint|10/10|[13, 0, 0, 0]|500.71|501.47|3.66|
|real13|500|v17|10/10|[13, 0, 0, 0]|488.62|501.34|0.26|
|real13|500|v18|10/10|[13, 0, 0, 0]|1.16|2.08|0.76|
|real13|2000|timefold-original-LA|10/10|[13, 0, 0, 0]|2000.71|2001.62|4.33|
|real13|2000|timefold-tabu-joint|10/10|[13, 0, 0, 0]|2000.71|2002.08|3.48|
|real13|2000|v17|10/10|[13, 0, 0, 0]|486.19|495.30|0.25|
|real13|2000|v18|10/10|[13, 0, 0, 0]|1.02|2.01|0.67|
|real13-replan|100|timefold-original-LA|10/10|[13, 0, 0, 0]|101.25|108.05|2.19|
|real13-replan|100|timefold-tabu-joint|10/10|[13, 0, 0, 0]|101.14|101.35|1.85|
|real13-replan|100|v17|10/10|[13, 0, 0, 0]|100.49|101.26|0.19|
|real13-replan|100|v18|10/10|[13, 0, 0, 0]|0.32|0.47|0.06|
|real13-replan|400|timefold-original-LA|10/10|[13, 0, 0, 0]|401.84|402.84|3.00|
|real13-replan|400|timefold-tabu-joint|10/10|[13, 0, 0, 0]|401.56|402.29|2.78|
|real13-replan|400|v17|10/10|[13, 0, 0, 0]|400.41|401.35|0.21|
|real13-replan|400|v18|10/10|[13, 0, 0, 0]|0.48|1.07|0.08|
|real13-replan|500|timefold-original-LA|10/10|[13, 0, 0, 0]|501.50|502.42|3.02|
|real13-replan|500|timefold-tabu-joint|10/10|[13, 0, 0, 0]|500.78|501.74|1.91|
|real13-replan|500|v17|10/10|[13, 0, 0, 0]|492.32|500.49|0.19|
|real13-replan|500|v18|10/10|[13, 0, 0, 0]|0.46|0.91|0.07|
|real13-replan|2000|timefold-original-LA|10/10|[13, 0, 0, 0]|2001.19|2002.59|2.62|
|real13-replan|2000|timefold-tabu-joint|10/10|[13, 0, 0, 0]|2000.83|2001.94|1.95|
|real13-replan|2000|v17|10/10|[13, 0, 0, 0]|489.04|503.68|0.23|
|real13-replan|2000|v18|10/10|[13, 0, 0, 0]|0.46|0.63|0.09|

No universal/framework superiority follows. Timefold can win; inspect quality vectors before latency. Original whole-scenario JFactor integration remains a separate pending blueprint, not silently replaced by this scheduler. GPU/browser visuals not measured.
