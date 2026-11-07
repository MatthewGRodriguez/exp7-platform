# v20 fresh matched results

1300 measured outputs +80 discarded warmups. Same AppleM3, actual Timefold2.8.0, five methods,10 repeats/profile. See README and FREEZE. All quality comparisons below are feasibility-first then exact unchanged lex vector, NOT timing wins.

| Scope / opponent | v20 wins | Quality ties | v20 losses |
|---|---:|---:|---:|
|all vs v18|95|163|2|
|all vs v19|117|140|3|
|all vs timefold-original-LA|176|80|4|
|all vs timefold-tabu-joint|180|80|0|
|400ms vs v18|40|40|0|
|400ms vs v19|39|40|1|
|400ms vs timefold-original-LA|59|20|1|
|400ms vs timefold-tabu-joint|60|20|0|

## Every profile (upper-central actual lex vector; p95 from10=max)
|Instance|Budget ms|Method|Feasible|Lex quality|Median ms|p95 ms|
|---|---:|---|---:|---|---:|---:|
|generated24|100|timefold-original-LA|0/10|None|101.480|109.636|
|generated24|100|timefold-tabu-joint|0/10|None|101.512|104.450|
|generated24|100|v18|10/10|[6, 4, 0, 0]|100.079|104.716|
|generated24|100|v19|10/10|[16, 4, 0, 0]|101.745|106.210|
|generated24|100|v20|10/10|[5, 4, 0, 0]|96.215|98.666|
|generated24|400|timefold-original-LA|0/10|None|401.256|402.511|
|generated24|400|timefold-tabu-joint|0/10|None|401.057|401.580|
|generated24|400|v18|10/10|[6, 4, 0, 0]|400.083|400.135|
|generated24|400|v19|10/10|[6, 4, 0, 0]|226.405|238.141|
|generated24|400|v20|10/10|[5, 4, 0, 0]|394.755|396.370|
|generated24|500|timefold-original-LA|0/10|None|501.108|501.851|
|generated24|500|timefold-tabu-joint|0/10|None|500.974|501.779|
|generated24|500|v18|10/10|[6, 4, 0, 0]|500.161|500.332|
|generated24|500|v19|10/10|[6, 4, 0, 0]|225.234|250.561|
|generated24|500|v20|10/10|[5, 4, 0, 0]|495.329|497.129|
|generated24|2000|timefold-original-LA|0/10|None|2001.267|2004.572|
|generated24|2000|timefold-tabu-joint|0/10|None|2001.406|2001.904|
|generated24|2000|v18|10/10|[6, 4, 0, 0]|1282.243|1622.171|
|generated24|2000|v19|10/10|[6, 4, 0, 0]|227.091|254.525|
|generated24|2000|v20|10/10|[5, 4, 0, 0]|1318.915|1489.518|
|generated24-replan|100|timefold-original-LA|7/10|[14, 3, 20, 15090]|102.475|123.638|
|generated24-replan|100|timefold-tabu-joint|10/10|[13, 4, 7, 5940]|101.561|111.224|
|generated24-replan|100|v18|10/10|[12, 4, 12, 13980]|100.162|100.356|
|generated24-replan|100|v19|10/10|[18, 3, 4, 4080]|101.532|102.138|
|generated24-replan|100|v20|10/10|[9, 4, 12, 13980]|96.714|98.891|
|generated24-replan|400|timefold-original-LA|8/10|[10, 3, 19, 16560]|401.459|403.374|
|generated24-replan|400|timefold-tabu-joint|10/10|[12, 4, 9, 7140]|401.547|403.148|
|generated24-replan|400|v18|10/10|[9, 4, 15, 17280]|400.123|400.631|
|generated24-replan|400|v19|10/10|[12, 4, 12, 13980]|197.667|202.490|
|generated24-replan|400|v20|10/10|[8, 4, 15, 17280]|394.353|396.748|
|generated24-replan|500|timefold-original-LA|8/10|[9, 4, 20, 13500]|502.018|504.784|
|generated24-replan|500|timefold-tabu-joint|10/10|[11, 4, 12, 9270]|502.048|504.098|
|generated24-replan|500|v18|10/10|[9, 4, 15, 17280]|500.093|500.684|
|generated24-replan|500|v19|10/10|[12, 4, 12, 13980]|197.778|204.034|
|generated24-replan|500|v20|10/10|[8, 4, 15, 17280]|495.793|508.474|
|generated24-replan|2000|timefold-original-LA|9/10|[7, 4, 21, 19290]|2002.254|2003.773|
|generated24-replan|2000|timefold-tabu-joint|10/10|[10, 4, 14, 10050]|2002.641|2006.890|
|generated24-replan|2000|v18|10/10|[7, 4, 16, 18840]|1781.504|1888.789|
|generated24-replan|2000|v19|10/10|[11, 4, 14, 14100]|198.986|215.259|
|generated24-replan|2000|v20|10/10|[7, 4, 16, 18780]|1831.393|1945.531|
|generated48|100|timefold-original-LA|0/10|None|106.172|120.557|
|generated48|100|timefold-tabu-joint|0/10|None|102.898|127.790|
|generated48|100|v18|10/10|[10, 5, 0, 0]|100.184|100.251|
|generated48|100|v19|0/10|None|103.353|106.935|
|generated48|100|v20|10/10|[10, 5, 0, 0]|93.740|95.006|
|generated48|400|timefold-original-LA|0/10|None|403.602|407.606|
|generated48|400|timefold-tabu-joint|0/10|None|402.734|415.647|
|generated48|400|v18|10/10|[10, 5, 0, 0]|400.237|401.142|
|generated48|400|v19|10/10|[10, 5, 0, 0]|403.125|413.942|
|generated48|400|v20|10/10|[10, 5, 0, 0]|393.758|394.305|
|generated48|500|timefold-original-LA|0/10|None|503.122|507.708|
|generated48|500|timefold-tabu-joint|0/10|None|502.831|525.446|
|generated48|500|v18|10/10|[10, 5, 0, 0]|500.210|500.401|
|generated48|500|v19|10/10|[10, 5, 0, 0]|503.005|504.253|
|generated48|500|v20|10/10|[10, 5, 0, 0]|493.843|494.619|
|generated48|2000|timefold-original-LA|0/10|None|2006.492|2008.957|
|generated48|2000|timefold-tabu-joint|0/10|None|2005.009|2007.871|
|generated48|2000|v18|10/10|[10, 5, 0, 0]|1169.421|1441.905|
|generated48|2000|v19|10/10|[10, 5, 0, 0]|986.499|1194.237|
|generated48|2000|v20|10/10|[10, 5, 0, 0]|1943.397|2005.758|
|generated48-replan|100|timefold-original-LA|10/10|[33, 5, 41, 44820]|104.204|117.437|
|generated48-replan|100|timefold-tabu-joint|10/10|[29, 5, 10, 9000]|103.816|121.658|
|generated48-replan|100|v18|10/10|[10, 5, 32, 44040]|100.270|100.967|
|generated48-replan|100|v19|0/10|None|103.020|103.730|
|generated48-replan|100|v20|10/10|[10, 5, 32, 44040]|93.743|94.092|
|generated48-replan|400|timefold-original-LA|10/10|[26, 4, 34, 34980]|403.079|404.094|
|generated48-replan|400|timefold-tabu-joint|10/10|[23, 6, 17, 17310]|402.966|405.664|
|generated48-replan|400|v18|10/10|[10, 5, 32, 44040]|400.203|400.607|
|generated48-replan|400|v19|10/10|[10, 5, 32, 44040]|403.102|403.574|
|generated48-replan|400|v20|10/10|[10, 5, 32, 44040]|392.638|392.985|
|generated48-replan|500|timefold-original-LA|10/10|[24, 5, 38, 42120]|503.132|505.027|
|generated48-replan|500|timefold-tabu-joint|10/10|[22, 6, 20, 25350]|503.655|505.515|
|generated48-replan|500|v18|10/10|[10, 5, 32, 44040]|500.142|500.269|
|generated48-replan|500|v19|10/10|[10, 5, 32, 44040]|502.924|503.782|
|generated48-replan|500|v20|10/10|[10, 5, 32, 44040]|492.697|493.320|
|generated48-replan|2000|timefold-original-LA|10/10|[16, 5, 39, 36990]|2003.411|2007.035|
|generated48-replan|2000|timefold-tabu-joint|10/10|[19, 6, 23, 19590]|2006.374|2007.829|
|generated48-replan|2000|v18|10/10|[10, 5, 32, 44040]|1841.779|1961.864|
|generated48-replan|2000|v19|10/10|[10, 5, 32, 44040]|917.029|1192.028|
|generated48-replan|2000|v20|10/10|[10, 5, 32, 44040]|1994.997|1995.672|
|heldout-30-202611071|400|timefold-original-LA|0/10|None|401.807|402.843|
|heldout-30-202611071|400|timefold-tabu-joint|0/10|None|401.427|404.552|
|heldout-30-202611071|400|v18|10/10|[17, 5, 0, 0]|400.254|401.116|
|heldout-30-202611071|400|v19|10/10|[21, 5, 0, 0]|349.072|382.007|
|heldout-30-202611071|400|v20|10/10|[14, 5, 0, 0]|397.003|398.085|
|heldout-60-202611072|400|timefold-original-LA|0/10|None|403.995|408.378|
|heldout-60-202611072|400|timefold-tabu-joint|0/10|None|403.878|406.860|
|heldout-60-202611072|400|v18|10/10|[24, 9, 0, 0]|400.401|401.144|
|heldout-60-202611072|400|v19|10/10|[40, 8, 0, 0]|401.578|403.845|
|heldout-60-202611072|400|v20|10/10|[22, 9, 0, 0]|393.982|395.867|
|real13|100|timefold-original-LA|10/10|[13, 0, 0, 0]|101.340|106.090|
|real13|100|timefold-tabu-joint|10/10|[13, 0, 0, 0]|101.391|102.791|
|real13|100|v18|10/10|[13, 0, 0, 0]|0.644|1.150|
|real13|100|v19|10/10|[13, 0, 0, 0]|18.096|73.702|
|real13|100|v20|10/10|[13, 0, 0, 0]|0.777|3.092|
|real13|400|timefold-original-LA|10/10|[13, 0, 0, 0]|400.718|402.640|
|real13|400|timefold-tabu-joint|10/10|[13, 0, 0, 0]|400.559|401.333|
|real13|400|v18|10/10|[13, 0, 0, 0]|0.496|3.272|
|real13|400|v19|10/10|[13, 0, 0, 0]|17.529|18.216|
|real13|400|v20|10/10|[13, 0, 0, 0]|0.552|1.081|
|real13|500|timefold-original-LA|10/10|[13, 0, 0, 0]|500.721|501.685|
|real13|500|timefold-tabu-joint|10/10|[13, 0, 0, 0]|500.732|501.080|
|real13|500|v18|10/10|[13, 0, 0, 0]|0.474|0.713|
|real13|500|v19|10/10|[13, 0, 0, 0]|15.602|18.106|
|real13|500|v20|10/10|[13, 0, 0, 0]|0.538|1.236|
|real13|2000|timefold-original-LA|10/10|[13, 0, 0, 0]|2000.685|2001.696|
|real13|2000|timefold-tabu-joint|10/10|[13, 0, 0, 0]|2000.747|2002.536|
|real13|2000|v18|10/10|[13, 0, 0, 0]|0.638|1.072|
|real13|2000|v19|10/10|[13, 0, 0, 0]|17.623|21.185|
|real13|2000|v20|10/10|[13, 0, 0, 0]|0.662|1.097|
|real13-replan|100|timefold-original-LA|10/10|[13, 0, 0, 0]|101.196|104.316|
|real13-replan|100|timefold-tabu-joint|10/10|[13, 0, 0, 0]|101.088|102.755|
|real13-replan|100|v18|10/10|[13, 0, 0, 0]|0.280|2.498|
|real13-replan|100|v19|10/10|[13, 0, 0, 0]|16.413|31.991|
|real13-replan|100|v20|10/10|[13, 0, 0, 0]|0.294|0.436|
|real13-replan|400|timefold-original-LA|10/10|[13, 0, 0, 0]|400.638|401.283|
|real13-replan|400|timefold-tabu-joint|10/10|[13, 0, 0, 0]|400.726|401.548|
|real13-replan|400|v18|10/10|[13, 0, 0, 0]|0.308|0.483|
|real13-replan|400|v19|10/10|[13, 0, 0, 0]|16.829|22.724|
|real13-replan|400|v20|10/10|[13, 0, 0, 0]|0.272|0.411|
|real13-replan|500|timefold-original-LA|10/10|[13, 0, 0, 0]|500.602|503.286|
|real13-replan|500|timefold-tabu-joint|10/10|[13, 0, 0, 0]|500.542|501.187|
|real13-replan|500|v18|10/10|[13, 0, 0, 0]|0.253|0.439|
|real13-replan|500|v19|10/10|[13, 0, 0, 0]|15.771|19.359|
|real13-replan|500|v20|10/10|[13, 0, 0, 0]|0.296|0.442|
|real13-replan|2000|timefold-original-LA|10/10|[13, 0, 0, 0]|2001.068|2006.119|
|real13-replan|2000|timefold-tabu-joint|10/10|[13, 0, 0, 0]|2001.128|2002.858|
|real13-replan|2000|v18|10/10|[13, 0, 0, 0]|0.412|1.785|
|real13-replan|2000|v19|10/10|[13, 0, 0, 0]|17.948|27.303|
|real13-replan|2000|v20|10/10|[13, 0, 0, 0]|0.457|0.795|

## All v20 pairwise losses (no omitted cases)

### all vs v18
- generated24 budget100 seed0: v20[7, 4, 0, 0] vs[6, 4, 0, 0]
- generated24-replan budget100 seed2: v20[12, 3, 9, 6120] vs[6, 4, 17, 16200]

### all vs v19
- generated24-replan budget400 seed8: v20[8, 4, 15, 17280] vs[7, 4, 15, 16080]
- generated24-replan budget2000 seed2: v20[7, 4, 16, 18780] vs[6, 4, 17, 16200]
- generated24-replan budget2000 seed6: v20[7, 4, 16, 18780] vs[6, 4, 17, 16200]

### all vs timefold-original-LA
- generated24-replan budget400 seed3: v20[8, 4, 15, 17280] vs[8, 3, 18, 9390]
- generated24-replan budget500 seed3: v20[8, 4, 15, 17280] vs[8, 3, 18, 9390]
- generated24-replan budget2000 seed1: v20[7, 4, 16, 18780] vs[6, 4, 19, 11910]
- generated24-replan budget2000 seed5: v20[7, 4, 16, 18780] vs[7, 4, 16, 11280]

### all vs timefold-tabu-joint

## Contribution accounting
{
  "results": 260,
  "actualBestResults": 159,
  "strictNativeImprovementOverOwnSeed": 95,
  "retainedV18": 165,
  "zeroBestResults": 101,
  "totalActionProbes": 1065278,
  "totalOuterBest": 159,
  "totalNestedSimulations": 5563,
  "improvements": "Full per-result details in SUMMARY.json / raw JSON"
}

This is a heuristic external scenario generator plus actual original non-atomic Best over a restricted pool; NOT unrestricted engine calendar search or proven general superiority. Some results are explicitly retained v18/0Best. No GPU or browser measurements. Cold startup not remeasured.
