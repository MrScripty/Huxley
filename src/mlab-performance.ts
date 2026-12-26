// Copyright waived for M-Lab NDT measurement data (CC0 1.0); derived from official Monthly Stats.
export const mlabCityPerformance={
 area:'Puerto Princesa City',countryCode:'PH',subdivisionCode:'41',subdivision:'Mimaropa',
 periodStart:'2026-10-01',periodEndExclusive:'2026-11-01',
 downloads:{tests:4601,p25Mbps:8.5062819039356,medianMbps:39.9120286812664,p75Mbps:92.52005128745635,medianMinimumRttMs:36.194},
 uploads:{tests:3163,p25Mbps:2.598316265965939,medianMbps:24.10958169915949,p75Mbps:78.42505218622144},
 source:'https://www.measurementlab.net/kb/monthly-stats-dataset/',
 license:'CC0 1.0',licenseSource:'https://www.measurementlab.net/frequently-asked-questions/',
 manifest:'https://storage.googleapis.com/mlab-sandbox-iqb-us-central1/manifest/v0/manifest.json',
 downloadFile:'https://storage.googleapis.com/mlab-sandbox-iqb-us-central1/cache/v1/20261001T000000Z/20261101T000000Z/downloads_by_country_city/data.parquet',
 downloadSha256:'77f6717b2a25977ef068cd1b4bfeea9dd59bd72e222b0c6b741e06dc32e3524c',
 uploadFile:'https://storage.googleapis.com/mlab-sandbox-iqb-us-central1/cache/v1/20261001T000000Z/20261101T000000Z/uploads_by_country_city/data.parquet',
 uploadSha256:'22560fa4495f50400a36eb7b19c11cfa1b143942af89546623e95ffee796898e'
} as const;
export const mlabScopeNote='Opt-in Network Diagnostic Test (NDT) results grouped by city inferred from IP geolocation, which can be wrong; not a representative survey. Counts are tests, not unique devices or households; upload and download are distinct populations. Fixed/mobile mix unknown. Not live results, network coverage, fiber availability, cell signal, uptime or service guarantees. No other Palawan city qualified here; a separate Puerto Princesa row assigned to Western Visayas and ambiguous Roxas row were excluded.';
export function appendMlabCityPerformance(container:HTMLElement){
 const d=mlabCityPerformance, section=document.createElement('details'),summary=document.createElement('summary');
 summary.textContent='Internet test performance · Puerto Princesa City · October 2026'; section.append(summary);
 const note=document.createElement('p');note.className='muted';note.textContent=mlabScopeNote;section.append(note);
 const table=document.createElement('table');
 const caption=document.createElement('caption');caption.textContent='Measured NDT test distributions, Mbps';table.append(caption);
 const header=table.insertRow();for(const label of ['Direction','Tests','25th percentile','Median','75th percentile']){const th=document.createElement('th');th.scope='col';th.textContent=label;header.append(th)}
 for(const [label,stats] of [['Download',d.downloads],['Upload',d.uploads]] as const){const row=table.insertRow(),name=document.createElement('th');name.scope='row';name.textContent=label;row.append(name);for(const value of [stats.tests.toLocaleString('en-US'),stats.p25Mbps.toFixed(2),stats.medianMbps.toFixed(2),stats.p75Mbps.toFixed(2)])row.insertCell().textContent=value;}
 const scroll=document.createElement('div');scroll.style.overflowX='auto';scroll.append(table);section.append(scroll);
 const latency=document.createElement('p');latency.textContent='Median minimum round-trip time: '+d.downloads.medianMinimumRttMs.toFixed(1)+' ms (download tests to M-Lab endpoints; not loaded latency or network uptime).';section.append(latency);
 for(const [url,label] of [[d.source,'M-Lab NDT Monthly Stats · October 2026'],[d.licenseSource,'M-Lab data license · CC0 1.0']] as const){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label;const p=document.createElement('p');p.append(a);section.append(p);}
 container.append(section);
}
