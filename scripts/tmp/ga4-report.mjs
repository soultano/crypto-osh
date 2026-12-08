const tok = process.env.T, P = "561607695";
const run = async (body) => { const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${P}:runReport`, { method: "POST", headers: { authorization: `Bearer ${tok}`, "content-type": "application/json" }, body: JSON.stringify(body) }); return r.json(); };
const ranges = [{ startDate: "7daysAgo", endDate: "yesterday", name: "w" }, { startDate: "14daysAgo", endDate: "8daysAgo", name: "pw" }, { startDate: "28daysAgo", endDate: "yesterday", name: "m" }, { startDate: "56daysAgo", endDate: "29daysAgo", name: "pm" }];
const tot = ["activeUsers","newUsers","sessions","screenPageViews","bounceRate","engagementRate","averageSessionDuration","engagedSessions"].map(name=>({name}));
const show = (t, j) => { console.log("\n### " + t); if (j.error) return console.log(JSON.stringify(j.error)); for (const r of j.rows ?? []) console.log([...r.dimensionValues.map(d=>d.value), ...r.metricValues.map(m=>(+m.value).toFixed(2))].join(" | ")); };
show("totals (dateRange)", await run({ dateRanges: ranges, metrics: tot }));
show("daily 28d", await run({ dateRanges: [ranges[2]], dimensions: [{name:"date"}], metrics: [{name:"activeUsers"},{name:"sessions"}], orderBys: [{dimension:{dimensionName:"date"}}] }));
for (const rg of [ranges[0], ranges[2]]) {
  show(`channel ${rg.name}`, await run({ dateRanges: [rg], dimensions: [{name:"sessionDefaultChannelGroup"}], metrics: [{name:"sessions"},{name:"activeUsers"},{name:"engagementRate"},{name:"averageSessionDuration"}], orderBys: [{metric:{metricName:"sessions"},desc:true}] }));
  show(`source ${rg.name}`, await run({ dateRanges: [rg], dimensions: [{name:"sessionSource"}], metrics: [{name:"sessions"},{name:"engagementRate"},{name:"averageSessionDuration"}], orderBys: [{metric:{metricName:"sessions"},desc:true}], limit: 15 }));
  show(`pages ${rg.name} (views, users, engSec, engSec/user)`, await run({ dateRanges: [rg], dimensions: [{name:"pagePath"}], metrics: [{name:"screenPageViews"},{name:"activeUsers"},{name:"userEngagementDuration"}], orderBys: [{metric:{metricName:"screenPageViews"},desc:true}], limit: 30 }));
  show(`pages by time ${rg.name}`, await run({ dateRanges: [rg], dimensions: [{name:"pagePath"}], metrics: [{name:"userEngagementDuration"},{name:"activeUsers"},{name:"screenPageViews"}], orderBys: [{metric:{metricName:"userEngagementDuration"},desc:true}], limit: 15 }));
  show(`landing bounce ${rg.name}`, await run({ dateRanges: [rg], dimensions: [{name:"landingPage"}], metrics: [{name:"sessions"},{name:"bounceRate"},{name:"averageSessionDuration"}], orderBys: [{metric:{metricName:"sessions"},desc:true}], limit: 15 }));
  show(`country ${rg.name}`, await run({ dateRanges: [rg], dimensions: [{name:"country"}], metrics: [{name:"activeUsers"}], orderBys: [{metric:{metricName:"activeUsers"},desc:true}], limit: 6 }));
  show(`device ${rg.name}`, await run({ dateRanges: [rg], dimensions: [{name:"deviceCategory"}], metrics: [{name:"activeUsers"}] }));
}
// Search Console
const sc = await (await fetch("https://www.googleapis.com/webmasters/v3/sites", { headers: { authorization: `Bearer ${tok}` } })).json();
console.log("\n### GSC sites", JSON.stringify(sc));
for (const s of sc.siteEntry ?? []) {
  const d = (n) => new Date(Date.now() - n*864e5).toISOString().slice(0,10);
  const q = async (body) => (await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(s.siteUrl)}/searchAnalytics/query`, { method: "POST", headers: { authorization: `Bearer ${tok}`, "content-type": "application/json" }, body: JSON.stringify(body) })).json();
  console.log(s.siteUrl, "28d", JSON.stringify(await q({ startDate: d(30), endDate: d(1), dataState: "all" })));
  console.log(s.siteUrl, "queries", JSON.stringify(await q({ startDate: d(30), endDate: d(1), dimensions: ["query"], rowLimit: 15, dataState: "all" })));
}
