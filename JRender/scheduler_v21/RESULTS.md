# v21 fresh matched results

1700 measured outputs +120 discarded warmups. Same AppleM3, actual Timefold2.8.0, five methods,10 repeats/existing and5/unseen profile. See README and FREEZE. All quality comparisons below are feasibility-first then exact unchanged lex vector, NOT timing wins.

| Scope / opponent | v21 wins | Quality ties | v21 losses |
|---|---:|---:|---:|
|all vs v18|88|247|5|
|all vs v20|25|271|44|
|all vs timefold-original-LA|190|120|30|
|all vs timefold-tabu-joint|189|120|31|
|existing vs v18|68|187|5|
|existing vs v20|10|210|40|
|existing vs timefold-original-LA|176|80|4|
|existing vs timefold-tabu-joint|179|80|1|
|unseen vs v18|20|60|0|
|unseen vs v20|15|61|4|
|unseen vs timefold-original-LA|14|40|26|
|unseen vs timefold-tabu-joint|10|40|30|
|100ms vs v18|2|77|1|
|100ms vs v20|2|58|20|
|100ms vs timefold-original-LA|43|30|7|
|100ms vs timefold-tabu-joint|44|30|6|
|400ms vs v18|41|55|4|
|400ms vs v20|12|77|11|
|400ms vs timefold-original-LA|65|30|5|
|400ms vs timefold-tabu-joint|63|30|7|

## Every profile (upper-central actual lex vector; p95 nearest rank (10existing /5unseen)=max)
|Instance|Budget ms|Method|Feasible|Lex quality|Median ms|p95 ms|
|---|---:|---|---:|---|---:|---:|
|generated24|100|timefold-original-LA|0/10|None|101.474|101.809|
|generated24|100|timefold-tabu-joint|0/10|None|101.220|101.771|
|generated24|100|v18|10/10|[6, 4, 0, 0]|100.067|100.285|
|generated24|100|v20|10/10|[5, 4, 0, 0]|95.794|96.453|
|generated24|100|v21|10/10|[6, 4, 0, 0]|100.123|102.488|
|generated24|400|timefold-original-LA|0/10|None|401.203|401.736|
|generated24|400|timefold-tabu-joint|0/10|None|401.191|402.722|
|generated24|400|v18|10/10|[6, 4, 0, 0]|400.085|400.283|
|generated24|400|v20|10/10|[5, 4, 0, 0]|394.522|396.264|
|generated24|400|v21|10/10|[5, 4, 0, 0]|393.905|396.176|
|generated24|500|timefold-original-LA|0/10|None|501.130|502.416|
|generated24|500|timefold-tabu-joint|0/10|None|500.955|501.973|
|generated24|500|v18|10/10|[6, 4, 0, 0]|500.159|500.342|
|generated24|500|v20|10/10|[5, 4, 0, 0]|494.734|495.551|
|generated24|500|v21|10/10|[5, 4, 0, 0]|493.904|494.956|
|generated24|2000|timefold-original-LA|0/10|None|2001.351|2003.414|
|generated24|2000|timefold-tabu-joint|0/10|None|2001.118|2003.709|
|generated24|2000|v18|10/10|[6, 4, 0, 0]|1277.938|1342.812|
|generated24|2000|v20|10/10|[5, 4, 0, 0]|1416.412|1759.142|
|generated24|2000|v21|10/10|[5, 4, 0, 0]|1272.300|1491.302|
|generated24-replan|100|timefold-original-LA|7/10|[13, 3, 23, 17550]|101.624|102.296|
|generated24-replan|100|timefold-tabu-joint|10/10|[13, 3, 7, 7680]|101.101|102.099|
|generated24-replan|100|v18|10/10|[12, 4, 12, 13980]|100.100|100.284|
|generated24-replan|100|v20|10/10|[9, 4, 12, 13980]|96.366|97.409|
|generated24-replan|100|v21|10/10|[12, 4, 12, 13980]|100.241|100.307|
|generated24-replan|400|timefold-original-LA|8/10|[10, 4, 22, 17520]|401.490|404.065|
|generated24-replan|400|timefold-tabu-joint|10/10|[12, 4, 9, 7530]|401.442|404.983|
|generated24-replan|400|v18|10/10|[9, 4, 15, 17280]|400.130|400.262|
|generated24-replan|400|v20|10/10|[8, 4, 15, 17220]|394.900|399.023|
|generated24-replan|400|v21|10/10|[8, 4, 15, 17280]|400.675|401.060|
|generated24-replan|500|timefold-original-LA|8/10|[9, 4, 20, 13500]|501.466|505.068|
|generated24-replan|500|timefold-tabu-joint|10/10|[11, 4, 12, 9630]|501.589|503.874|
|generated24-replan|500|v18|10/10|[9, 4, 15, 17280]|500.105|500.159|
|generated24-replan|500|v20|10/10|[8, 4, 15, 17280]|494.565|497.755|
|generated24-replan|500|v21|10/10|[8, 4, 15, 17280]|500.688|501.079|
|generated24-replan|2000|timefold-original-LA|9/10|[7, 4, 21, 19290]|2003.335|2005.299|
|generated24-replan|2000|timefold-tabu-joint|10/10|[10, 4, 14, 10260]|2002.769|2003.721|
|generated24-replan|2000|v18|10/10|[7, 4, 16, 18840]|1779.642|1931.275|
|generated24-replan|2000|v20|10/10|[7, 4, 16, 18780]|1926.985|1997.941|
|generated24-replan|2000|v21|10/10|[7, 4, 16, 18840]|1851.347|2002.028|
|generated48|100|timefold-original-LA|0/10|None|102.843|104.088|
|generated48|100|timefold-tabu-joint|0/10|None|103.037|103.726|
|generated48|100|v18|10/10|[10, 5, 0, 0]|100.150|100.756|
|generated48|100|v20|10/10|[10, 5, 0, 0]|93.731|94.918|
|generated48|100|v21|10/10|[10, 5, 0, 0]|100.202|100.787|
|generated48|400|timefold-original-LA|0/10|None|402.823|407.571|
|generated48|400|timefold-tabu-joint|0/10|None|402.792|403.813|
|generated48|400|v18|10/10|[10, 5, 0, 0]|400.096|400.174|
|generated48|400|v20|10/10|[10, 5, 0, 0]|393.502|394.051|
|generated48|400|v21|10/10|[10, 5, 0, 0]|393.910|394.047|
|generated48|500|timefold-original-LA|0/10|None|503.566|507.857|
|generated48|500|timefold-tabu-joint|0/10|None|503.162|506.315|
|generated48|500|v18|10/10|[10, 5, 0, 0]|500.149|500.712|
|generated48|500|v20|10/10|[10, 5, 0, 0]|493.421|493.914|
|generated48|500|v21|10/10|[10, 5, 0, 0]|493.598|494.401|
|generated48|2000|timefold-original-LA|0/10|None|2007.749|2014.992|
|generated48|2000|timefold-tabu-joint|0/10|None|2002.972|2008.502|
|generated48|2000|v18|10/10|[10, 5, 0, 0]|1180.197|1307.654|
|generated48|2000|v20|10/10|[10, 5, 0, 0]|2001.611|2003.755|
|generated48|2000|v21|10/10|[10, 5, 0, 0]|1989.318|2003.103|
|generated48-replan|100|timefold-original-LA|10/10|[33, 5, 34, 40260]|103.033|104.062|
|generated48-replan|100|timefold-tabu-joint|10/10|[28, 6, 10, 8250]|103.234|108.726|
|generated48-replan|100|v18|10/10|[10, 5, 32, 44040]|100.099|100.172|
|generated48-replan|100|v20|10/10|[10, 5, 32, 44040]|93.727|93.739|
|generated48-replan|100|v21|10/10|[10, 5, 32, 44040]|100.249|100.692|
|generated48-replan|400|timefold-original-LA|10/10|[26, 4, 34, 34980]|402.926|409.931|
|generated48-replan|400|timefold-tabu-joint|10/10|[23, 6, 17, 20940]|403.714|407.994|
|generated48-replan|400|v18|10/10|[10, 5, 32, 44040]|400.231|400.336|
|generated48-replan|400|v20|10/10|[10, 5, 32, 44040]|392.357|392.922|
|generated48-replan|400|v21|10/10|[10, 5, 32, 44040]|400.370|401.281|
|generated48-replan|500|timefold-original-LA|10/10|[24, 5, 36, 34170]|503.098|503.982|
|generated48-replan|500|timefold-tabu-joint|10/10|[23, 6, 17, 17310]|503.123|505.856|
|generated48-replan|500|v18|10/10|[10, 5, 32, 44040]|500.154|500.594|
|generated48-replan|500|v20|10/10|[10, 5, 32, 44040]|492.450|492.784|
|generated48-replan|500|v21|10/10|[10, 5, 32, 44040]|500.349|500.398|
|generated48-replan|2000|timefold-original-LA|10/10|[16, 5, 39, 36990]|2006.533|2007.976|
|generated48-replan|2000|timefold-tabu-joint|10/10|[20, 5, 25, 24540]|2006.954|2013.852|
|generated48-replan|2000|v18|10/10|[10, 5, 32, 44040]|1887.249|2001.396|
|generated48-replan|2000|v20|10/10|[10, 5, 32, 44040]|1993.446|1995.288|
|generated48-replan|2000|v21|10/10|[10, 5, 32, 44040]|2000.769|2001.873|
|heldout-30-202611071|400|timefold-original-LA|0/10|None|402.136|403.752|
|heldout-30-202611071|400|timefold-tabu-joint|0/10|None|402.067|404.114|
|heldout-30-202611071|400|v18|10/10|[17, 5, 0, 0]|400.247|400.351|
|heldout-30-202611071|400|v20|10/10|[14, 5, 0, 0]|396.745|405.512|
|heldout-30-202611071|400|v21|10/10|[14, 5, 0, 0]|397.498|398.661|
|heldout-60-202611072|400|timefold-original-LA|0/10|None|406.705|414.026|
|heldout-60-202611072|400|timefold-tabu-joint|0/10|None|405.915|410.641|
|heldout-60-202611072|400|v18|10/10|[25, 9, 0, 0]|400.525|400.755|
|heldout-60-202611072|400|v20|10/10|[26, 9, 0, 0]|395.573|402.021|
|heldout-60-202611072|400|v21|10/10|[22, 9, 0, 0]|393.576|397.601|
|real13|100|timefold-original-LA|10/10|[13, 0, 0, 0]|101.070|101.647|
|real13|100|timefold-tabu-joint|10/10|[13, 0, 0, 0]|100.733|101.212|
|real13|100|v18|10/10|[13, 0, 0, 0]|0.543|0.721|
|real13|100|v20|10/10|[13, 0, 0, 0]|0.623|0.725|
|real13|100|v21|10/10|[13, 0, 0, 0]|0.641|1.216|
|real13|400|timefold-original-LA|10/10|[13, 0, 0, 0]|400.864|401.619|
|real13|400|timefold-tabu-joint|10/10|[13, 0, 0, 0]|400.946|401.532|
|real13|400|v18|10/10|[13, 0, 0, 0]|0.535|1.081|
|real13|400|v20|10/10|[13, 0, 0, 0]|1.161|1.748|
|real13|400|v21|10/10|[13, 0, 0, 0]|0.593|1.210|
|real13|500|timefold-original-LA|10/10|[13, 0, 0, 0]|500.772|502.874|
|real13|500|timefold-tabu-joint|10/10|[13, 0, 0, 0]|500.672|516.145|
|real13|500|v18|10/10|[13, 0, 0, 0]|0.510|0.858|
|real13|500|v20|10/10|[13, 0, 0, 0]|0.961|1.150|
|real13|500|v21|10/10|[13, 0, 0, 0]|0.568|1.339|
|real13|2000|timefold-original-LA|10/10|[13, 0, 0, 0]|2000.582|2032.355|
|real13|2000|timefold-tabu-joint|10/10|[13, 0, 0, 0]|2001.504|2003.152|
|real13|2000|v18|10/10|[13, 0, 0, 0]|0.631|4.925|
|real13|2000|v20|10/10|[13, 0, 0, 0]|1.037|7.214|
|real13|2000|v21|10/10|[13, 0, 0, 0]|0.668|2.167|
|real13-replan|100|timefold-original-LA|10/10|[13, 0, 0, 0]|101.207|101.425|
|real13-replan|100|timefold-tabu-joint|10/10|[13, 0, 0, 0]|101.029|101.647|
|real13-replan|100|v18|10/10|[13, 0, 0, 0]|0.297|0.467|
|real13-replan|100|v20|10/10|[13, 0, 0, 0]|0.322|0.399|
|real13-replan|100|v21|10/10|[13, 0, 0, 0]|0.290|0.444|
|real13-replan|400|timefold-original-LA|10/10|[13, 0, 0, 0]|400.762|402.027|
|real13-replan|400|timefold-tabu-joint|10/10|[13, 0, 0, 0]|400.953|401.639|
|real13-replan|400|v18|10/10|[13, 0, 0, 0]|0.269|0.534|
|real13-replan|400|v20|10/10|[13, 0, 0, 0]|0.470|0.688|
|real13-replan|400|v21|10/10|[13, 0, 0, 0]|0.294|0.771|
|real13-replan|500|timefold-original-LA|10/10|[13, 0, 0, 0]|500.886|507.982|
|real13-replan|500|timefold-tabu-joint|10/10|[13, 0, 0, 0]|500.883|502.407|
|real13-replan|500|v18|10/10|[13, 0, 0, 0]|0.308|0.528|
|real13-replan|500|v20|10/10|[13, 0, 0, 0]|0.400|1.252|
|real13-replan|500|v21|10/10|[13, 0, 0, 0]|0.283|0.765|
|real13-replan|2000|timefold-original-LA|10/10|[13, 0, 0, 0]|2001.161|2007.264|
|real13-replan|2000|timefold-tabu-joint|10/10|[13, 0, 0, 0]|2000.979|2004.668|
|real13-replan|2000|v18|10/10|[13, 0, 0, 0]|0.393|2.429|
|real13-replan|2000|v20|10/10|[13, 0, 0, 0]|0.709|1.014|
|real13-replan|2000|v21|10/10|[13, 0, 0, 0]|0.555|2.109|
|unseen-diamond-conditional20|100|timefold-original-LA|5/5|[0, 13, 0, 0]|100.599|100.693|
|unseen-diamond-conditional20|100|timefold-tabu-joint|5/5|[0, 13, 0, 0]|100.080|100.557|
|unseen-diamond-conditional20|100|v18|5/5|[0, 13, 0, 0]|100.052|100.064|
|unseen-diamond-conditional20|100|v20|5/5|[0, 13, 0, 0]|93.761|93.770|
|unseen-diamond-conditional20|100|v21|5/5|[0, 13, 0, 0]|100.113|100.133|
|unseen-diamond-conditional20|400|timefold-original-LA|5/5|[0, 13, 0, 0]|400.504|400.940|
|unseen-diamond-conditional20|400|timefold-tabu-joint|5/5|[0, 13, 0, 0]|401.338|407.493|
|unseen-diamond-conditional20|400|v18|5/5|[0, 13, 0, 0]|400.389|401.239|
|unseen-diamond-conditional20|400|v20|5/5|[0, 13, 0, 0]|390.072|390.126|
|unseen-diamond-conditional20|400|v21|5/5|[0, 13, 0, 0]|390.083|390.167|
|unseen-diamond-conditional20|500|timefold-original-LA|5/5|[0, 13, 0, 0]|500.545|502.439|
|unseen-diamond-conditional20|500|timefold-tabu-joint|5/5|[0, 13, 0, 0]|500.758|501.137|
|unseen-diamond-conditional20|500|v18|5/5|[0, 13, 0, 0]|500.123|501.083|
|unseen-diamond-conditional20|500|v20|5/5|[0, 13, 0, 0]|490.087|492.041|
|unseen-diamond-conditional20|500|v21|5/5|[0, 13, 0, 0]|490.080|490.212|
|unseen-diamond-conditional20|2000|timefold-original-LA|5/5|[0, 13, 0, 0]|2000.431|2002.007|
|unseen-diamond-conditional20|2000|timefold-tabu-joint|5/5|[0, 13, 0, 0]|2000.437|2001.644|
|unseen-diamond-conditional20|2000|v18|5/5|[0, 13, 0, 0]|602.611|730.495|
|unseen-diamond-conditional20|2000|v20|5/5|[0, 13, 0, 0]|642.906|776.580|
|unseen-diamond-conditional20|2000|v21|5/5|[0, 13, 0, 0]|649.032|953.429|
|unseen-fragmented-deadlines12|100|timefold-original-LA|5/5|[0, 8, 0, 0]|100.224|100.697|
|unseen-fragmented-deadlines12|100|timefold-tabu-joint|5/5|[0, 8, 0, 0]|100.671|101.030|
|unseen-fragmented-deadlines12|100|v18|5/5|[0, 8, 0, 0]|67.336|73.203|
|unseen-fragmented-deadlines12|100|v20|5/5|[0, 8, 0, 0]|67.988|91.667|
|unseen-fragmented-deadlines12|100|v21|5/5|[0, 8, 0, 0]|72.984|74.008|
|unseen-fragmented-deadlines12|400|timefold-original-LA|5/5|[0, 8, 0, 0]|400.655|401.373|
|unseen-fragmented-deadlines12|400|timefold-tabu-joint|5/5|[0, 8, 0, 0]|401.206|402.422|
|unseen-fragmented-deadlines12|400|v18|5/5|[0, 8, 0, 0]|69.755|105.002|
|unseen-fragmented-deadlines12|400|v20|5/5|[0, 8, 0, 0]|69.837|79.177|
|unseen-fragmented-deadlines12|400|v21|5/5|[0, 8, 0, 0]|73.756|91.898|
|unseen-fragmented-deadlines12|500|timefold-original-LA|5/5|[0, 8, 0, 0]|500.495|501.344|
|unseen-fragmented-deadlines12|500|timefold-tabu-joint|5/5|[0, 8, 0, 0]|501.115|502.989|
|unseen-fragmented-deadlines12|500|v18|5/5|[0, 8, 0, 0]|63.443|80.149|
|unseen-fragmented-deadlines12|500|v20|5/5|[0, 8, 0, 0]|67.049|98.603|
|unseen-fragmented-deadlines12|500|v21|5/5|[0, 8, 0, 0]|69.262|74.477|
|unseen-fragmented-deadlines12|2000|timefold-original-LA|5/5|[0, 8, 0, 0]|2000.846|2006.149|
|unseen-fragmented-deadlines12|2000|timefold-tabu-joint|5/5|[0, 8, 0, 0]|2002.070|2005.365|
|unseen-fragmented-deadlines12|2000|v18|5/5|[0, 8, 0, 0]|78.267|104.552|
|unseen-fragmented-deadlines12|2000|v20|5/5|[0, 8, 0, 0]|65.918|92.938|
|unseen-fragmented-deadlines12|2000|v21|5/5|[0, 8, 0, 0]|72.059|142.161|
|unseen-parallel-capacity16|100|timefold-original-LA|5/5|[10, 10, 0, 0]|100.241|101.725|
|unseen-parallel-capacity16|100|timefold-tabu-joint|3/5|[10, 9, 0, 0]|99.961|103.279|
|unseen-parallel-capacity16|100|v18|5/5|[9, 11, 0, 0]|100.038|100.188|
|unseen-parallel-capacity16|100|v20|5/5|[8, 12, 0, 0]|99.703|103.145|
|unseen-parallel-capacity16|100|v21|5/5|[9, 11, 0, 0]|100.105|100.837|
|unseen-parallel-capacity16|400|timefold-original-LA|5/5|[9, 7, 0, 0]|400.936|402.500|
|unseen-parallel-capacity16|400|timefold-tabu-joint|5/5|[10, 8, 0, 0]|400.713|401.185|
|unseen-parallel-capacity16|400|v18|5/5|[8, 11, 0, 0]|363.429|400.076|
|unseen-parallel-capacity16|400|v20|5/5|[8, 11, 0, 0]|368.204|368.858|
|unseen-parallel-capacity16|400|v21|5/5|[8, 11, 0, 0]|371.970|374.425|
|unseen-parallel-capacity16|500|timefold-original-LA|5/5|[9, 7, 0, 0]|500.638|506.373|
|unseen-parallel-capacity16|500|timefold-tabu-joint|5/5|[8, 10, 0, 0]|500.455|501.063|
|unseen-parallel-capacity16|500|v18|5/5|[8, 11, 0, 0]|375.842|439.134|
|unseen-parallel-capacity16|500|v20|5/5|[8, 11, 0, 0]|357.011|407.225|
|unseen-parallel-capacity16|500|v21|5/5|[8, 11, 0, 0]|368.152|414.138|
|unseen-parallel-capacity16|2000|timefold-original-LA|5/5|[8, 9, 0, 0]|2000.620|2002.192|
|unseen-parallel-capacity16|2000|timefold-tabu-joint|5/5|[8, 7, 0, 0]|2000.241|2004.160|
|unseen-parallel-capacity16|2000|v18|5/5|[9, 11, 0, 0]|260.023|464.520|
|unseen-parallel-capacity16|2000|v20|5/5|[8, 12, 0, 0]|272.861|603.525|
|unseen-parallel-capacity16|2000|v21|5/5|[8, 12, 0, 0]|281.460|555.831|
|unseen-pinned-rolling16|100|timefold-original-LA|5/5|[0, 3, 13, 330]|100.313|100.545|
|unseen-pinned-rolling16|100|timefold-tabu-joint|5/5|[0, 3, 13, 60]|100.072|100.367|
|unseen-pinned-rolling16|100|v18|5/5|[0, 3, 13, 780]|100.032|100.036|
|unseen-pinned-rolling16|100|v20|5/5|[0, 3, 13, 780]|92.912|93.721|
|unseen-pinned-rolling16|100|v21|5/5|[0, 3, 13, 780]|100.077|100.083|
|unseen-pinned-rolling16|400|timefold-original-LA|5/5|[0, 3, 13, 120]|401.580|402.189|
|unseen-pinned-rolling16|400|timefold-tabu-joint|5/5|[0, 3, 13, 60]|400.389|401.069|
|unseen-pinned-rolling16|400|v18|5/5|[0, 3, 13, 780]|339.846|352.267|
|unseen-pinned-rolling16|400|v20|5/5|[0, 3, 13, 780]|340.781|361.526|
|unseen-pinned-rolling16|400|v21|5/5|[0, 3, 13, 480]|359.710|372.267|
|unseen-pinned-rolling16|500|timefold-original-LA|5/5|[0, 3, 13, 90]|500.322|500.695|
|unseen-pinned-rolling16|500|timefold-tabu-joint|5/5|[0, 3, 13, 60]|500.801|501.335|
|unseen-pinned-rolling16|500|v18|5/5|[0, 3, 13, 780]|331.279|369.148|
|unseen-pinned-rolling16|500|v20|5/5|[0, 3, 13, 780]|354.813|426.994|
|unseen-pinned-rolling16|500|v21|5/5|[0, 3, 13, 480]|360.535|395.538|
|unseen-pinned-rolling16|2000|timefold-original-LA|5/5|[0, 3, 13, 60]|2000.678|2002.527|
|unseen-pinned-rolling16|2000|timefold-tabu-joint|5/5|[0, 3, 13, 60]|2000.358|2002.545|
|unseen-pinned-rolling16|2000|v18|5/5|[0, 3, 13, 780]|331.234|492.802|
|unseen-pinned-rolling16|2000|v20|5/5|[0, 3, 13, 780]|334.732|389.391|
|unseen-pinned-rolling16|2000|v21|5/5|[0, 3, 13, 480]|344.374|490.498|

## All v21 pairwise losses (no omitted cases)

### all vs v18
- generated24-replan budget100 seed6: v21[12, 4, 12, 13980] vs[9, 4, 15, 17280]
- generated48-replan budget400 seed3: v21[10, 5, 34, 46800] vs[10, 5, 32, 44040]
- heldout-60-202611072 budget400 seed0: v21[28, 8, 0, 0] vs[25, 9, 0, 0]
- heldout-60-202611072 budget400 seed1: v21[27, 9, 0, 0] vs[25, 9, 0, 0]
- heldout-60-202611072 budget400 seed9: v21[33, 8, 0, 0] vs[25, 9, 0, 0]

### all vs v20
- generated24-replan budget100 seed0: v21[12, 4, 12, 13980] vs[9, 4, 12, 13980]
- generated24 budget100 seed1: v21[6, 4, 0, 0] vs[5, 4, 0, 0]
- generated24-replan budget100 seed1: v21[12, 4, 12, 13980] vs[9, 4, 12, 13980]
- generated24 budget100 seed2: v21[6, 4, 0, 0] vs[5, 4, 0, 0]
- generated24-replan budget100 seed3: v21[9, 4, 15, 17280] vs[9, 4, 12, 13980]
- generated24 budget100 seed3: v21[6, 4, 0, 0] vs[5, 4, 0, 0]
- generated24-replan budget100 seed4: v21[12, 4, 12, 13980] vs[9, 4, 12, 13980]
- generated24 budget100 seed4: v21[6, 4, 0, 0] vs[5, 4, 0, 0]
- generated24 budget100 seed5: v21[6, 4, 0, 0] vs[5, 4, 0, 0]
- generated24-replan budget100 seed5: v21[9, 4, 15, 17280] vs[9, 4, 12, 13980]
- generated24 budget100 seed6: v21[6, 4, 0, 0] vs[5, 4, 0, 0]
- generated24-replan budget100 seed6: v21[12, 4, 12, 13980] vs[9, 4, 12, 13980]
- generated24 budget100 seed7: v21[6, 4, 0, 0] vs[5, 4, 0, 0]
- generated24 budget100 seed8: v21[6, 4, 0, 0] vs[5, 4, 0, 0]
- generated24-replan budget100 seed8: v21[9, 4, 15, 17280] vs[9, 4, 12, 13980]
- generated24-replan budget100 seed9: v21[12, 4, 12, 13980] vs[9, 4, 12, 13980]
- generated24-replan budget400 seed2: v21[8, 4, 15, 17280] vs[8, 4, 15, 17220]
- generated24-replan budget400 seed3: v21[8, 4, 15, 17280] vs[8, 4, 15, 17220]
- generated24-replan budget400 seed5: v21[8, 4, 15, 17280] vs[7, 4, 17, 17340]
- generated24-replan budget400 seed6: v21[8, 4, 15, 17280] vs[8, 4, 15, 17220]
- generated24-replan budget400 seed7: v21[8, 4, 15, 17280] vs[8, 4, 15, 17220]
- generated24-replan budget400 seed8: v21[8, 4, 15, 17280] vs[8, 4, 15, 17220]
- generated24-replan budget400 seed9: v21[8, 4, 15, 17280] vs[8, 4, 15, 17220]
- generated24-replan budget500 seed0: v21[8, 4, 15, 17280] vs[8, 4, 15, 17220]
- generated24-replan budget500 seed2: v21[8, 4, 15, 17280] vs[8, 4, 15, 17220]
- generated24-replan budget500 seed3: v21[8, 4, 15, 17280] vs[8, 4, 15, 17220]
- generated24-replan budget500 seed8: v21[8, 4, 15, 17280] vs[8, 4, 15, 17220]
- generated24-replan budget2000 seed0: v21[7, 4, 16, 18840] vs[7, 4, 16, 18780]
- generated24-replan budget2000 seed1: v21[7, 4, 16, 18840] vs[7, 4, 16, 18780]
- generated24-replan budget2000 seed2: v21[7, 4, 16, 18840] vs[7, 4, 16, 18780]
- generated24-replan budget2000 seed3: v21[7, 4, 16, 18840] vs[7, 4, 16, 18780]
- generated24-replan budget2000 seed5: v21[7, 4, 16, 18840] vs[7, 4, 16, 18780]
- generated24-replan budget2000 seed6: v21[7, 4, 16, 18840] vs[7, 4, 16, 18780]
- generated24-replan budget2000 seed7: v21[7, 4, 16, 18840] vs[7, 4, 16, 18780]
- generated24-replan budget2000 seed8: v21[7, 4, 16, 18840] vs[7, 4, 16, 18780]
- generated24-replan budget2000 seed9: v21[7, 4, 16, 18840] vs[7, 4, 16, 18780]
- heldout-60-202611072 budget400 seed0: v21[28, 8, 0, 0] vs[22, 9, 0, 0]
- heldout-60-202611072 budget400 seed1: v21[27, 9, 0, 0] vs[24, 9, 0, 0]
- heldout-60-202611072 budget400 seed5: v21[25, 9, 0, 0] vs[23, 9, 0, 0]
- heldout-60-202611072 budget400 seed9: v21[33, 8, 0, 0] vs[26, 9, 0, 0]
- unseen-parallel-capacity16 budget100 seed0: v21[9, 11, 0, 0] vs[8, 12, 0, 0]
- unseen-parallel-capacity16 budget100 seed2: v21[9, 11, 0, 0] vs[8, 12, 0, 0]
- unseen-parallel-capacity16 budget100 seed3: v21[9, 11, 0, 0] vs[8, 12, 0, 0]
- unseen-parallel-capacity16 budget100 seed4: v21[9, 11, 0, 0] vs[8, 12, 0, 0]

### all vs timefold-original-LA
- generated24-replan budget100 seed9: v21[12, 4, 12, 13980] vs[11, 3, 20, 17340]
- generated24-replan budget500 seed3: v21[8, 4, 15, 17280] vs[8, 3, 18, 9390]
- generated24-replan budget2000 seed1: v21[7, 4, 16, 18840] vs[6, 4, 19, 11910]
- generated24-replan budget2000 seed5: v21[7, 4, 16, 18840] vs[7, 4, 16, 11280]
- unseen-pinned-rolling16 budget100 seed0: v21[0, 3, 13, 780] vs[0, 3, 13, 390]
- unseen-pinned-rolling16 budget100 seed1: v21[0, 3, 13, 780] vs[0, 3, 13, 330]
- unseen-parallel-capacity16 budget100 seed1: v21[9, 11, 0, 0] vs[9, 9, 0, 0]
- unseen-pinned-rolling16 budget100 seed2: v21[0, 3, 13, 780] vs[0, 3, 13, 330]
- unseen-pinned-rolling16 budget100 seed3: v21[0, 3, 13, 780] vs[0, 3, 13, 450]
- unseen-pinned-rolling16 budget100 seed4: v21[0, 3, 13, 780] vs[0, 3, 13, 270]
- unseen-pinned-rolling16 budget400 seed0: v21[0, 3, 13, 480] vs[0, 3, 13, 120]
- unseen-pinned-rolling16 budget400 seed1: v21[0, 3, 13, 480] vs[0, 3, 13, 120]
- unseen-pinned-rolling16 budget400 seed2: v21[0, 3, 13, 480] vs[0, 3, 13, 90]
- unseen-pinned-rolling16 budget400 seed3: v21[0, 3, 13, 480] vs[0, 3, 13, 120]
- unseen-pinned-rolling16 budget400 seed4: v21[0, 3, 13, 480] vs[0, 3, 13, 120]
- unseen-pinned-rolling16 budget500 seed0: v21[0, 3, 13, 480] vs[0, 3, 13, 120]
- unseen-pinned-rolling16 budget500 seed1: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-parallel-capacity16 budget500 seed1: v21[8, 11, 0, 0] vs[8, 9, 0, 0]
- unseen-pinned-rolling16 budget500 seed2: v21[0, 3, 13, 480] vs[0, 3, 13, 90]
- unseen-pinned-rolling16 budget500 seed3: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-pinned-rolling16 budget500 seed4: v21[0, 3, 13, 480] vs[0, 3, 13, 120]
- unseen-pinned-rolling16 budget2000 seed0: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-pinned-rolling16 budget2000 seed1: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-parallel-capacity16 budget2000 seed1: v21[8, 12, 0, 0] vs[8, 7, 0, 0]
- unseen-pinned-rolling16 budget2000 seed2: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-parallel-capacity16 budget2000 seed2: v21[8, 12, 0, 0] vs[8, 9, 0, 0]
- unseen-pinned-rolling16 budget2000 seed3: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-parallel-capacity16 budget2000 seed3: v21[8, 12, 0, 0] vs[8, 11, 0, 0]
- unseen-parallel-capacity16 budget2000 seed4: v21[8, 12, 0, 0] vs[8, 9, 0, 0]
- unseen-pinned-rolling16 budget2000 seed4: v21[0, 3, 13, 480] vs[0, 3, 13, 60]

### all vs timefold-tabu-joint
- generated24-replan budget100 seed4: v21[12, 4, 12, 13980] vs[12, 4, 10, 5940]
- unseen-pinned-rolling16 budget100 seed0: v21[0, 3, 13, 780] vs[0, 3, 13, 60]
- unseen-pinned-rolling16 budget100 seed1: v21[0, 3, 13, 780] vs[0, 3, 13, 60]
- unseen-pinned-rolling16 budget100 seed2: v21[0, 3, 13, 780] vs[0, 3, 13, 60]
- unseen-pinned-rolling16 budget100 seed3: v21[0, 3, 13, 780] vs[0, 3, 13, 60]
- unseen-pinned-rolling16 budget100 seed4: v21[0, 3, 13, 780] vs[0, 3, 13, 60]
- unseen-pinned-rolling16 budget400 seed0: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-pinned-rolling16 budget400 seed1: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-pinned-rolling16 budget400 seed2: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-pinned-rolling16 budget400 seed3: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-parallel-capacity16 budget400 seed3: v21[8, 11, 0, 0] vs[8, 10, 0, 0]
- unseen-parallel-capacity16 budget400 seed4: v21[8, 11, 0, 0] vs[8, 8, 0, 0]
- unseen-pinned-rolling16 budget400 seed4: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-pinned-rolling16 budget500 seed0: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-pinned-rolling16 budget500 seed1: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-pinned-rolling16 budget500 seed2: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-parallel-capacity16 budget500 seed2: v21[8, 11, 0, 0] vs[8, 9, 0, 0]
- unseen-pinned-rolling16 budget500 seed3: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-parallel-capacity16 budget500 seed3: v21[8, 11, 0, 0] vs[8, 10, 0, 0]
- unseen-parallel-capacity16 budget500 seed4: v21[8, 11, 0, 0] vs[8, 8, 0, 0]
- unseen-pinned-rolling16 budget500 seed4: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-parallel-capacity16 budget2000 seed0: v21[8, 11, 0, 0] vs[8, 6, 0, 0]
- unseen-pinned-rolling16 budget2000 seed0: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-pinned-rolling16 budget2000 seed1: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-parallel-capacity16 budget2000 seed1: v21[8, 12, 0, 0] vs[8, 6, 0, 0]
- unseen-pinned-rolling16 budget2000 seed2: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-parallel-capacity16 budget2000 seed2: v21[8, 12, 0, 0] vs[8, 7, 0, 0]
- unseen-pinned-rolling16 budget2000 seed3: v21[0, 3, 13, 480] vs[0, 3, 13, 60]
- unseen-parallel-capacity16 budget2000 seed3: v21[8, 12, 0, 0] vs[8, 8, 0, 0]
- unseen-parallel-capacity16 budget2000 seed4: v21[8, 12, 0, 0] vs[8, 7, 0, 0]
- unseen-pinned-rolling16 budget2000 seed4: v21[0, 3, 13, 480] vs[0, 3, 13, 60]

## Contribution accounting
{
  "results": 340,
  "actualBestResults": 163,
  "strictNativeImprovementOverOwnSeed": 87,
  "retainedV18": 253,
  "zeroBestResults": 177,
  "totalActionProbes": 1310979,
  "totalOuterBest": 163,
  "totalNestedSimulations": 9112,
  "improvements": "Full per-result details in SUMMARY.json / raw JSON"
}

This is a heuristic external scenario generator plus actual original non-atomic Best over a restricted pool; NOT unrestricted engine calendar search or proven general superiority. Some results are explicitly retained v18/0Best. No GPU or browser measurements. Cold startup not remeasured.
