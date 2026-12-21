# Actual matched benchmark results

Measured 1040; discarded warmups 48. Same M3, actual Timefold2.8.0, four unchanged-objective variants. Full details/raw JSON retained.

Quality is the upper-central observed lex tuple; only complete neutral-valid outputs count. p95 is nearest-rank from10samples, therefore the maximum at this sample size.

| Instance | Budget | Solver | Feasible | Lex score | Median solve ms | p95 ms | Median first feasible ms |
|---|---:|---|---:|---|---:|---:|---:|
|generated24|100|timefold-original-LA|0/10|None|101.29|102.04|—|
|generated24|100|timefold-tabu-joint|0/10|None|101.44|102.27|—|
|generated24|100|v18|10/10|[6, 4, 0, 0]|100.06|100.22|2.74|
|generated24|100|v19|10/10|[11, 4, 0, 0]|101.48|101.72|50.49|
|generated24|400|timefold-original-LA|0/10|None|401.17|401.45|—|
|generated24|400|timefold-tabu-joint|0/10|None|401.02|401.87|—|
|generated24|400|v18|10/10|[6, 4, 0, 0]|400.07|400.67|2.45|
|generated24|400|v19|10/10|[6, 4, 0, 0]|221.09|242.69|116.94|
|generated24|500|timefold-original-LA|0/10|None|500.86|501.15|—|
|generated24|500|timefold-tabu-joint|0/10|None|500.99|501.32|—|
|generated24|500|v18|10/10|[6, 4, 0, 0]|500.08|500.26|2.53|
|generated24|500|v19|10/10|[6, 4, 0, 0]|220.33|226.05|117.17|
|generated24|2000|timefold-original-LA|0/10|None|2000.95|2001.75|—|
|generated24|2000|timefold-tabu-joint|0/10|None|2000.85|2004.19|—|
|generated24|2000|v18|10/10|[6, 4, 0, 0]|1283.28|1345.53|2.78|
|generated24|2000|v19|10/10|[6, 4, 0, 0]|221.09|226.06|117.21|
|generated24-replan|100|timefold-original-LA|7/10|[13, 3, 23, 17550]|101.41|101.80|16.17|
|generated24-replan|100|timefold-tabu-joint|10/10|[13, 3, 7, 7680]|101.39|102.17|8.37|
|generated24-replan|100|v18|10/10|[12, 4, 12, 13980]|100.13|100.23|2.03|
|generated24-replan|100|v19|10/10|[18, 3, 4, 4080]|101.36|101.61|49.38|
|generated24-replan|400|timefold-original-LA|8/10|[10, 3, 19, 16560]|401.01|401.65|21.56|
|generated24-replan|400|timefold-tabu-joint|10/10|[12, 4, 9, 7140]|401.34|402.71|8.43|
|generated24-replan|400|v18|10/10|[9, 4, 15, 17280]|400.13|400.92|1.94|
|generated24-replan|400|v19|10/10|[9, 4, 15, 17280]|194.75|210.83|116.64|
|generated24-replan|500|timefold-original-LA|8/10|[9, 4, 20, 13500]|500.88|501.49|21.36|
|generated24-replan|500|timefold-tabu-joint|10/10|[11, 4, 12, 9270]|500.95|502.25|7.99|
|generated24-replan|500|v18|10/10|[9, 4, 15, 17280]|500.08|500.12|1.90|
|generated24-replan|500|v19|10/10|[12, 4, 12, 13980]|193.24|196.89|116.28|
|generated24-replan|2000|timefold-original-LA|9/10|[7, 4, 21, 19290]|2001.06|2002.18|27.94|
|generated24-replan|2000|timefold-tabu-joint|10/10|[10, 4, 14, 10050]|2000.96|2001.74|7.77|
|generated24-replan|2000|v18|10/10|[7, 4, 16, 18840]|1865.66|1900.92|1.93|
|generated24-replan|2000|v19|10/10|[12, 4, 12, 13980]|194.77|197.91|116.69|
|generated48|100|timefold-original-LA|0/10|None|102.55|103.40|—|
|generated48|100|timefold-tabu-joint|0/10|None|103.03|103.41|—|
|generated48|100|v18|10/10|[10, 5, 0, 0]|100.11|100.97|8.06|
|generated48|100|v19|0/10|None|103.00|103.89|—|
|generated48|400|timefold-original-LA|0/10|None|402.67|403.34|—|
|generated48|400|timefold-tabu-joint|0/10|None|402.89|404.10|—|
|generated48|400|v18|10/10|[10, 5, 0, 0]|400.15|400.42|7.73|
|generated48|400|v19|10/10|[10, 5, 0, 0]|402.83|403.11|206.50|
|generated48|500|timefold-original-LA|0/10|None|502.19|504.26|—|
|generated48|500|timefold-tabu-joint|0/10|None|502.70|507.14|—|
|generated48|500|v18|10/10|[10, 5, 0, 0]|500.12|503.19|7.77|
|generated48|500|v19|10/10|[10, 5, 0, 0]|502.97|503.10|206.55|
|generated48|2000|timefold-original-LA|0/10|None|2002.48|2003.30|—|
|generated48|2000|timefold-tabu-joint|0/10|None|2002.45|2003.03|—|
|generated48|2000|v18|10/10|[10, 5, 0, 0]|1133.00|1141.11|7.66|
|generated48|2000|v19|10/10|[10, 5, 0, 0]|955.16|968.17|206.06|
|generated48-replan|100|timefold-original-LA|10/10|[32, 6, 34, 45360]|102.77|105.79|6.11|
|generated48-replan|100|timefold-tabu-joint|10/10|[28, 5, 12, 10290]|103.24|103.67|6.58|
|generated48-replan|100|v18|10/10|[10, 5, 32, 44040]|100.12|100.52|0.12|
|generated48-replan|100|v19|0/10|None|102.84|103.47|—|
|generated48-replan|400|timefold-original-LA|10/10|[25, 5, 35, 40740]|402.85|404.72|5.96|
|generated48-replan|400|timefold-tabu-joint|10/10|[23, 6, 17, 17310]|402.97|404.38|6.12|
|generated48-replan|400|v18|10/10|[10, 5, 32, 44040]|400.11|400.33|0.12|
|generated48-replan|400|v19|10/10|[10, 5, 32, 44040]|403.07|403.20|208.72|
|generated48-replan|500|timefold-original-LA|10/10|[24, 4, 35, 36060]|502.50|503.44|5.58|
|generated48-replan|500|timefold-tabu-joint|10/10|[22, 6, 20, 25350]|502.51|503.64|5.70|
|generated48-replan|500|v18|10/10|[10, 5, 32, 44040]|500.20|500.37|0.12|
|generated48-replan|500|v19|10/10|[10, 5, 32, 44040]|503.07|503.55|207.40|
|generated48-replan|2000|timefold-original-LA|10/10|[16, 5, 39, 36990]|2002.42|2005.49|5.41|
|generated48-replan|2000|timefold-tabu-joint|10/10|[19, 6, 23, 19230]|2002.59|2003.25|5.87|
|generated48-replan|2000|v18|10/10|[10, 5, 32, 44040]|1835.39|1933.80|0.13|
|generated48-replan|2000|v19|10/10|[10, 5, 32, 44040]|890.74|937.02|206.00|
|heldout-30-202611071|400|timefold-original-LA|0/10|None|401.15|401.51|—|
|heldout-30-202611071|400|timefold-tabu-joint|0/10|None|401.50|402.45|—|
|heldout-30-202611071|400|v18|10/10|[17, 5, 0, 0]|400.21|400.48|4.34|
|heldout-30-202611071|400|v19|10/10|[19, 5, 0, 0]|348.10|364.70|133.06|
|heldout-60-202611072|400|timefold-original-LA|0/10|None|403.44|405.10|—|
|heldout-60-202611072|400|timefold-tabu-joint|0/10|None|403.57|404.62|—|
|heldout-60-202611072|400|v18|10/10|[24, 9, 0, 0]|400.56|401.32|12.20|
|heldout-60-202611072|400|v19|10/10|[40, 8, 0, 0]|403.22|403.76|248.41|
|real13|100|timefold-original-LA|10/10|[13, 0, 0, 0]|101.18|101.45|3.73|
|real13|100|timefold-tabu-joint|10/10|[13, 0, 0, 0]|100.83|101.54|3.81|
|real13|100|v18|10/10|[13, 0, 0, 0]|0.52|1.11|0.35|
|real13|100|v19|10/10|[13, 0, 0, 0]|15.04|16.85|4.67|
|real13|400|timefold-original-LA|10/10|[13, 0, 0, 0]|400.85|401.29|3.49|
|real13|400|timefold-tabu-joint|10/10|[13, 0, 0, 0]|400.46|401.05|3.54|
|real13|400|v18|10/10|[13, 0, 0, 0]|0.51|1.35|0.33|
|real13|400|v19|10/10|[13, 0, 0, 0]|15.11|16.36|4.66|
|real13|500|timefold-original-LA|10/10|[13, 0, 0, 0]|500.70|501.09|3.46|
|real13|500|timefold-tabu-joint|10/10|[13, 0, 0, 0]|500.52|501.01|3.44|
|real13|500|v18|10/10|[13, 0, 0, 0]|0.55|2.60|0.37|
|real13|500|v19|10/10|[13, 0, 0, 0]|14.70|20.65|4.74|
|real13|2000|timefold-original-LA|10/10|[13, 0, 0, 0]|2000.32|2001.38|3.56|
|real13|2000|timefold-tabu-joint|10/10|[13, 0, 0, 0]|2000.71|2001.53|3.31|
|real13|2000|v18|10/10|[13, 0, 0, 0]|0.60|1.20|0.42|
|real13|2000|v19|10/10|[13, 0, 0, 0]|15.89|16.42|5.13|
|real13-replan|100|timefold-original-LA|10/10|[13, 0, 0, 0]|100.98|101.57|1.99|
|real13-replan|100|timefold-tabu-joint|10/10|[13, 0, 0, 0]|101.00|102.02|1.60|
|real13-replan|100|v18|10/10|[13, 0, 0, 0]|0.26|0.48|0.05|
|real13-replan|100|v19|10/10|[13, 0, 0, 0]|15.61|19.91|4.79|
|real13-replan|400|timefold-original-LA|10/10|[13, 0, 0, 0]|400.65|401.56|1.49|
|real13-replan|400|timefold-tabu-joint|10/10|[13, 0, 0, 0]|400.82|401.60|1.42|
|real13-replan|400|v18|10/10|[13, 0, 0, 0]|0.25|0.27|0.05|
|real13-replan|400|v19|10/10|[13, 0, 0, 0]|15.19|19.85|4.69|
|real13-replan|500|timefold-original-LA|10/10|[13, 0, 0, 0]|500.68|501.28|1.31|
|real13-replan|500|timefold-tabu-joint|10/10|[13, 0, 0, 0]|500.53|501.20|1.42|
|real13-replan|500|v18|10/10|[13, 0, 0, 0]|0.27|0.80|0.05|
|real13-replan|500|v19|10/10|[13, 0, 0, 0]|15.09|16.31|4.68|
|real13-replan|2000|timefold-original-LA|10/10|[13, 0, 0, 0]|2000.49|2001.02|1.26|
|real13-replan|2000|timefold-tabu-joint|10/10|[13, 0, 0, 0]|2000.55|2000.91|1.35|
|real13-replan|2000|v18|10/10|[13, 0, 0, 0]|0.38|0.57|0.05|
|real13-replan|2000|v19|10/10|[13, 0, 0, 0]|15.37|19.34|4.73|

No universal/framework superiority follows. Timefold can win; inspect quality vectors before latency. Original whole-scenario JFactor integration remains a separate pending blueprint, not silently replaced by this scheduler. GPU/browser visuals not measured.
