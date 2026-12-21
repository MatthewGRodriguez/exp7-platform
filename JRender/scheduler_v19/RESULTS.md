# Actual matched benchmark results

Measured 320; discarded warmups 48. Same M3, actual Timefold2.8.0, four unchanged-objective variants. Full details/raw JSON retained.

Quality is the upper-central observed lex tuple; only complete neutral-valid outputs count. p95 is nearest-rank from10samples, therefore the maximum at this sample size.

| Instance | Budget | Solver | Feasible | Lex score | Median solve ms | p95 ms | Median first feasible ms |
|---|---:|---|---:|---|---:|---:|---:|
|generated24|400|timefold-original-LA|0/10|None|401.22|407.37|—|
|generated24|400|timefold-tabu-joint|0/10|None|401.45|401.92|—|
|generated24|400|v18|10/10|[6, 4, 0, 0]|400.09|400.99|2.68|
|generated24|400|v19|10/10|[6, 4, 0, 0]|220.72|227.11|116.92|
|generated24-replan|400|timefold-original-LA|8/10|[10, 3, 19, 16560]|401.17|401.63|22.72|
|generated24-replan|400|timefold-tabu-joint|10/10|[12, 4, 9, 7140]|401.11|401.94|8.54|
|generated24-replan|400|v18|10/10|[9, 4, 15, 17280]|400.09|400.30|2.44|
|generated24-replan|400|v19|10/10|[12, 4, 12, 13980]|194.33|196.08|116.24|
|generated48|400|timefold-original-LA|0/10|None|402.85|403.67|—|
|generated48|400|timefold-tabu-joint|0/10|None|402.65|403.56|—|
|generated48|400|v18|10/10|[10, 5, 0, 0]|400.24|401.12|8.90|
|generated48|400|v19|10/10|[10, 5, 0, 0]|403.12|403.96|207.97|
|generated48-replan|400|timefold-original-LA|10/10|[25, 5, 35, 40740]|403.32|404.57|6.40|
|generated48-replan|400|timefold-tabu-joint|10/10|[23, 6, 17, 17310]|403.15|404.30|6.35|
|generated48-replan|400|v18|10/10|[10, 5, 32, 44040]|400.13|400.52|0.12|
|generated48-replan|400|v19|10/10|[10, 5, 32, 44040]|402.86|403.32|206.02|
|heldout-30-202611071|400|timefold-original-LA|0/10|None|401.70|403.54|—|
|heldout-30-202611071|400|timefold-tabu-joint|0/10|None|401.41|404.36|—|
|heldout-30-202611071|400|v18|10/10|[17, 5, 0, 0]|400.26|401.18|6.25|
|heldout-30-202611071|400|v19|10/10|[19, 5, 0, 0]|345.64|370.99|132.87|
|heldout-60-202611072|400|timefold-original-LA|0/10|None|403.83|404.93|—|
|heldout-60-202611072|400|timefold-tabu-joint|0/10|None|403.91|404.60|—|
|heldout-60-202611072|400|v18|10/10|[24, 9, 0, 0]|400.36|401.13|12.36|
|heldout-60-202611072|400|v19|10/10|[40, 8, 0, 0]|402.38|416.35|247.18|
|real13|400|timefold-original-LA|10/10|[13, 0, 0, 0]|400.77|401.19|3.64|
|real13|400|timefold-tabu-joint|10/10|[13, 0, 0, 0]|400.94|403.41|4.19|
|real13|400|v18|10/10|[13, 0, 0, 0]|0.53|0.68|0.36|
|real13|400|v19|10/10|[13, 0, 0, 0]|15.05|15.80|4.70|
|real13-replan|400|timefold-original-LA|10/10|[13, 0, 0, 0]|400.80|401.38|1.63|
|real13-replan|400|timefold-tabu-joint|10/10|[13, 0, 0, 0]|400.76|401.62|1.93|
|real13-replan|400|v18|10/10|[13, 0, 0, 0]|0.26|0.75|0.05|
|real13-replan|400|v19|10/10|[13, 0, 0, 0]|15.33|16.30|4.71|

No universal/framework superiority follows. Timefold can win; inspect quality vectors before latency. Original whole-scenario JFactor integration remains a separate pending blueprint, not silently replaced by this scheduler. GPU/browser visuals not measured.
