# TrendScope · US permit forecasts

**Issued December 30, 2026** · 17 US metros · 51 forecasts · January, Q1 and the first half of 2027

[See the forecast table](forecasts.csv) · [Check observed outcomes](RESULTS.md) · [Try the engine](https://trendscope.obdazizjon.workers.dev/#engine)

How many single-family homes will local authorities authorize? The TrendScope engine estimates that count from monthly building permits. It cannot measure buyer interest, home sales or campaign performance.

**Touring a new home?** These forecasts describe a metro. For a specific property, check what the builder offers. Use the [free two-home tour checklist](https://trendscope.obdazizjon.workers.dev/compare?src=github) to compare floor plans, included features and move-in dates. It runs in your browser and keeps your entries in the tab.

### One call to watch

For the New York metro in January, the forecast is **817 units**, down from **1,044** in January 2026. The estimated range is 533–870. This is the only January metro where the engine flags a clear direction. All 17 Q1 signals are inconclusive. The table includes every result, including estimates that simply repeat last year.

| Metro and source | January | Q1 | First half |
|:--|--:|--:|--:|
| [Austin](https://fred.stlouisfed.org/series/AUST448BP1FH) | 991 | 3,934 | 8,197 |
| [Dallas–Fort Worth](https://fred.stlouisfed.org/series/DALL148BP1FH) | 2,837 | 9,557 | 20,416 |
| [Houston](https://fred.stlouisfed.org/series/HOUS448BP1FH) | 3,322 | 11,333 | 22,904 |
| [Phoenix](https://fred.stlouisfed.org/series/PHOE004BP1FH) | 1,858 | 5,992 | 11,721 |
| [Atlanta](https://fred.stlouisfed.org/series/ATLA013BP1FH) | 1,612 | 5,248 | 10,773 |
| [Charlotte](https://fred.stlouisfed.org/series/CHAR737BP1FH) | 1,070 | 3,437 | 6,902 |
| [Tampa](https://fred.stlouisfed.org/series/TAMP312BP1FH) | 1,166 | 3,437 | 7,078 |
| [Orlando](https://fred.stlouisfed.org/series/ORLA712BP1FH) | 984 | 2,990 | 6,609 |
| [Nashville](https://fred.stlouisfed.org/series/NASH947BP1FH) | 922 | 3,071 | 6,605 |
| [Seattle](https://fred.stlouisfed.org/series/SEAT653BP1FH) | 538 | 1,568 | 3,323 |
| [Denver](https://fred.stlouisfed.org/series/DENV708BP1FH) | 583 | 1,837 | 3,832 |
| [Jacksonville](https://fred.stlouisfed.org/series/JACK212BP1FH) | 888 | 2,366 | 4,929 |
| [Las Vegas](https://fred.stlouisfed.org/series/LASV832BP1FH) | 651 | 2,063 | 3,887 |
| [Miami](https://fred.stlouisfed.org/series/MIAM112BP1FH) | 442 | 1,443 | 3,038 |
| [Chicago](https://fred.stlouisfed.org/series/CHIC917BP1FH) | 471 | 1,950 | 4,605 |
| [New York](https://fred.stlouisfed.org/series/NEWY636BP1FH) | 817 | 2,541 | 5,004 |
| [Los Angeles–Anaheim](https://fred.stlouisfed.org/series/LOSA106BP1FH) | 868 | 3,237 | 6,619 |

## What was known

The [input snapshot](inputs.json) contains 144 monthly counts for each metro, December 2014 through November 2026. We skip December 2026 to allow for publication lag. Metro names are short labels. The linked series define each geography.

Source — U.S. Census Bureau, [Building Permits Survey](https://www.census.gov/construction/bps/), new privately owned housing units authorized in 1-unit structures, monthly, not seasonally adjusted. Retrieved via [FRED, Federal Reserve Bank of St. Louis](https://fred.stlouisfed.org/) on December 30, 2026. Input revisions can change later reproductions, so use the committed snapshot.

## How the engine works

The [forecasting code](engine.mjs) uses no AI, keys or external packages. At each horizon, it evaluates five methods on earlier rolling periods. The candidates repeat last year, adjust for growth, estimate a seasonal profile, blend seasonal estimates or damp recent trends. The winner must also beat last year's error on 24 later windows or the engine issues last year's count. The estimated bounds use the 10th and 90th percentiles of past residuals, expanded to include the point estimate. These are empirical ranges with no promised coverage.

The direction flag requires the change to exceed the model's historical error relative to last year and the range to exclude last year's count. This screening rule does not test statistical significance.

## Historical check

| Revised historical data | Engine | Same quarter last year |
|---|---:|---:|
| WAPE over 323 metro-quarters | 15.93% | 17.52% |
| Outcomes inside the estimated range | 212 / 323 | — |

The [historical replay](backtest.csv) refits the full decision rule at each of 19 non-overlapping calendar quarters from Q1 2022 through Q3 2026. Each fit sees only months before the gap. Historical inputs reflect revisions available in the snapshot and the calculations use unrounded estimates. These figures cannot establish future performance.

## Scoring

For each horizon, compare the **published whole-unit forecasts** with the sum of monthly counts in January, January–March or January–June 2027. Score each horizon separately because they overlap. Keep the prior-year comparison frozen too.

* WAPE = sum of absolute misses across the 17 metros divided by the total observed units. Lower is better. The benchmark uses the same months one year earlier.
* Count an interval hit when the actual value lies between the published endpoints, inclusive.
* Wait for all months and all 17 series. Missing observations never count as zero. Keep the first complete snapshot our check captures per horizon. A later check may include revisions to earlier months. Never replace a previously captured result.

[GitHub Actions](https://github.com/OAzizjon/trendscope-forecasts/actions/workflows/score.yml) checks FRED on the 5th and 25th of February through August for the 2027 release. A failed download leaves the published files unchanged. Results remain pending until a complete check succeeds. The workflow can also be run manually.

## Reproduce locally

Use Node.js 22 or 24 from the repository root.

```sh
node verify.mjs
node test.mjs
node score.mjs --update
```

The first two commands work offline. They verify the published rows and exercise scoring with synthetic fixtures. The last command needs network access and writes any newly available results locally. The initial commit records the forecasts before the observation period. Read the [commit history](https://github.com/OAzizjon/trendscope-forecasts/commits/main/) to audit changes.
