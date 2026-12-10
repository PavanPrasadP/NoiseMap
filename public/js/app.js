(() => {
  const main = document.getElementById("mainContent");
  const charts = [];
  let map = null;
  let mapMarkers = [];
  let stationsCache = [];

  const state = { page: "dashboard", hours: 24 };
  const pages = {
    "/": ["dashboard", "Environmental Noise Overview", "Workspace", "Overview"],
    "/dashboard": ["dashboard", "Environmental Noise Overview", "Workspace", "Overview"],
    "/map": ["map", "Live Noise Monitoring Map", "Monitoring", "Live Noise Map"],
    "/analytics": ["analytics", "Noise Analytics & Reports", "Intelligence", "Analytics & Reports"],
    "/stations": ["stations", "Monitoring Stations", "Monitoring", "Monitoring Stations"],
    "/alerts": ["alerts", "Noise Alerts & Notifications", "Monitoring", "Noise Alerts"],
    "/sources": ["sources", "Data Sources & Connectivity", "System", "Data Sources"],
    "/about": ["about", "About NoiseMap", "Project", "About NoiseMap"]
  };

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  }

  function formatTime(value) {
    if (!value) return "Unavailable";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Unavailable" : date.toLocaleString("en-IN", {
      dateStyle: "medium", timeStyle: "short"
    });
  }

  function severityTag(station) {
    const level = station?.noise_level;
    if (!Number.isFinite(level)) return '<span class="status-tag tag-gray">Unknown</span>';
    if (level < 40) return '<span class="status-tag tag-green">Quiet</span>';
    if (level < 55) return '<span class="status-tag tag-yellow">Moderate</span>';
    if (level < 70) return '<span class="status-tag tag-orange">High</span>';
    return '<span class="status-tag tag-red">Critical</span>';
  }

  function loading() {
    main.innerHTML = '<div class="card loading-state"><div><div class="spinner"></div><p>Loading environmental data...</p></div></div>';
  }

  function errorState(error) {
    main.innerHTML = `<div class="card error-state"><div><div class="empty-icon">!</div><h2>Real data is temporarily unavailable</h2><p>${escapeHtml(error.message)}</p><button class="primary-button" onclick="location.reload()">Try again</button></div></div>`;
  }

  function emptyState(title, message) {
    return `<div class="card empty-state"><div><div class="empty-icon">⌁</div><h2>${escapeHtml(title)}</h2><p>${escapeHtml(message)}</p></div></div>`;
  }

  function destroyCharts() {
    while (charts.length) charts.pop().destroy();
  }

  function makeChart(id, config) {
    const canvas = document.getElementById(id);
    if (!canvas || typeof Chart === "undefined") return;
    const chart = new Chart(canvas, config);
    charts.push(chart);
  }

  async function loadDashboard() {
    loading();
    try {
      const response = await window.NoiseApi.dashboard();
      const data = response.data;
      if (!data.recent_activity.length) {
        main.innerHTML = emptyState("No monitoring data is currently available", "Connect a verified noise monitoring source to start visualizing environmental readings.");
        return;
      }
      main.innerHTML = `
        <div class="stats-grid">
          ${statCard("Average Noise", `${data.average_noise_level ?? "—"}<small> dB</small>`, "Average available reading", "≈")}
          ${statCard("Latest Reading", `${data.latest_reading?.noise_level ?? "—"}<small> dB</small>`, escapeHtml(data.latest_reading?.location || "Location unavailable"), "⌁")}
          ${statCard("Monitoring Stations", `${data.available_stations}/${data.total_stations}`, "Available / known", "◉")}
          ${statCard("High Noise Locations", `${data.high_noise_locations}`, `≥ ${data.high_noise_threshold} dB`, "▲")}
        </div>
        <div class="dashboard-grid">
          <section class="card panel">
            <div class="panel-header"><div><h2>Noise Trend</h2><p>Available 24-hour historical measurements</p></div>
              <div class="segmented"><button class="active" data-hours="24">24 Hours</button><button data-hours="168">7 Days</button><button data-hours="720">30 Days</button></div>
            </div>
            <div class="chart-wrap"><canvas id="trendChart"></canvas></div>
          </section>
          <section class="card panel"><div class="panel-header"><div><h2>Noise Distribution</h2><p>Latest station classifications</p></div></div><div class="chart-wrap small"><canvas id="distributionChart"></canvas></div></section>
        </div>
        <div class="bottom-grid">
          <section class="card panel"><div class="panel-header"><div><h2>Recent Monitoring Activity</h2><p>Latest station measurements</p></div></div>${activityTable(data.recent_activity)}</section>
          <section class="card panel"><div class="panel-header"><div><h2>Quick Actions</h2></div></div>
            <div class="quick-actions"><a class="quick-action" href="map/"><span>⌖</span>Explore Live Map</a><a class="quick-action" href="analytics/"><span>⌁</span>View Analytics</a><a class="quick-action" href="stations/"><span>◉</span>View Stations</a><a class="quick-action" href="alerts/"><span>♢</span>View Alerts</a></div>
          </section>
        </div>`;

      const history = data.history || [];
      const grouped = {};
      history.forEach((reading) => {
        const key = new Date(reading.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
        grouped[key] = grouped[key] || [];
        grouped[key].push(reading.noise_level);
      });
      const labels = Object.keys(grouped).slice(-48);
      const values = labels.map((label) => {
        const numbers = grouped[label];
        return Number((numbers.reduce((a, b) => a + b, 0) / numbers.length).toFixed(1));
      });
      makeChart("trendChart", {
        type:"line", data:{labels,datasets:[{label:"Average dB",data:values,borderColor:"#0d9488",backgroundColor:"rgba(13,148,136,.08)",fill:true,tension:.35,pointRadius:0,borderWidth:2}]},
        options:chartOptions()
      });
      const categories = {Quiet:0,Moderate:0,High:0,"Very High":0};
      data.recent_activity.forEach((station) => {
        if (station.noise_level < 40) categories.Quiet++;
        else if (station.noise_level < 55) categories.Moderate++;
        else if (station.noise_level < 70) categories.High++;
        else categories["Very High"]++;
      });
      makeChart("distributionChart", {type:"doughnut",data:{labels:Object.keys(categories),datasets:[{data:Object.values(categories),backgroundColor:["#16a34a","#f59e0b","#f97316","#dc2626"],borderWidth:0}]},options:{responsive:true,maintainAspectRatio:false,cutout:"68%",plugins:{legend:{position:"bottom",labels:{boxWidth:8,font:{size:10}}}}}});
      document.querySelectorAll("[data-hours]").forEach((button) => button.addEventListener("click", () => {
        document.querySelectorAll("[data-hours]").forEach((item) => item.classList.remove("active"));
        button.classList.add("active");
        loadAnalyticsHours(Number(button.dataset.hours), "trendChart");
      }));
    } catch (error) { errorState(error); }
  }

  function statCard(label, value, meta, icon) {
    return `<article class="card stat-card"><div class="stat-head"><span class="stat-label">${label}</span><span class="stat-icon">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-meta">${meta}</div></article>`;
  }

  function activityTable(stations) {
    return `<div class="table-wrap"><table class="data-table"><thead><tr><th>Station</th><th>Location</th><th>Reading</th><th>Updated</th><th>Source</th></tr></thead><tbody>${stations.map((station) => `<tr><td><div class="table-station"><span class="station-avatar">${escapeHtml(station.station_name?.charAt(0) || "?")}</span><strong>${escapeHtml(station.station_name)}</strong></div></td><td>${escapeHtml(station.location)}</td><td>${severityTag(station)} <strong>${station.noise_level}</strong> dB</td><td>${escapeHtml(formatTime(station.timestamp))}</td><td>${escapeHtml(station.source)}</td></tr>`).join("")}</tbody></table></div>`;
  }

  function chartOptions() {
    return {responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{display:false},ticks:{font:{size:9},maxTicksLimit:8}},y:{beginAtZero:false,grid:{color:"#eef2f7"},ticks:{font:{size:9}}}}};
  }

  async function loadAnalyticsHours(hours, chartId) {
    try {
      const result = await window.NoiseApi.analytics(hours);
      const readings = result.data.readings;
      const chart = charts.find((item) => item.canvas.id === chartId);
      if (!chart || !readings.length) return;
      const grouped = {};
      readings.forEach((reading) => {
        const date = new Date(reading.timestamp);
        const key = hours <= 24
          ? date.toLocaleTimeString("en-IN", {hour:"2-digit",minute:"2-digit"})
          : date.toLocaleDateString("en-IN", {day:"2-digit",month:"short"});
        grouped[key] = grouped[key] || [];
        grouped[key].push(reading.noise_level);
      });
      chart.data.labels = Object.keys(grouped).slice(-60);
      chart.data.datasets[0].data = chart.data.labels.map((key) => Number((grouped[key].reduce((a,b)=>a+b,0)/grouped[key].length).toFixed(1)));
      chart.update();
    } catch (error) { showToast(error.message); }
  }

  async function loadMap() {
    loading();
    try {
      const result = await window.NoiseApi.stations();
      stationsCache = result.data;
      const available = stationsCache.filter((station) => station.latitude !== null && station.longitude !== null);
      main.innerHTML = `
        <div class="toolbar"><select class="filter-select" id="mapFilter"><option value="all">All stations</option><option value="quiet">Lower noise (&lt;40 dB)</option><option value="moderate">Moderate noise</option><option value="high">High noise</option><option value="critical">Critical noise</option></select><button class="action-button" id="mapRefresh">Refresh map</button></div>
        ${available.length ? `<div class="map-layout"><section class="map-panel"><div id="map"></div></section><aside class="card station-list-panel" id="stationList"></aside></div>` : emptyState("Location data is unavailable", "The provider did not provide usable coordinates, so no stations can be placed on the map.")}`;
      if (!available.length) return;
      map = L.map("map").setView([13.0827, 80.2707], 10);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"&copy; OpenStreetMap contributors",maxZoom:19}).addTo(map);
      renderMapMarkers("all");
      document.getElementById("mapFilter").addEventListener("change", (event) => renderMapMarkers(event.target.value));
      document.getElementById("mapRefresh").addEventListener("click", () => loadMap());
    } catch (error) { errorState(error); }
  }

  function renderMapMarkers(filter) {
    mapMarkers.forEach((marker) => map.removeLayer(marker)); mapMarkers = [];
    const list = document.getElementById("stationList");
    const filtered = stationsCache.filter((station) => station.latitude !== null && station.longitude !== null).filter((station) => {
      if (filter === "quiet") return station.noise_level < 40;
      if (filter === "moderate") return station.noise_level >= 40 && station.noise_level < 55;
      if (filter === "high") return station.noise_level >= 55 && station.noise_level < 70;
      if (filter === "critical") return station.noise_level >= 70;
      return true;
    });
    list.innerHTML = filtered.map((station) => `<button class="station-list-item" data-station-id="${escapeHtml(station.station_id)}"><strong>${escapeHtml(station.station_name)}</strong><span>${station.noise_level} dB · ${escapeHtml(formatTime(station.timestamp))}</span></button>`).join("") || emptyState("No matching stations","Try a different noise category.");
    filtered.forEach((station) => {
      const color = station.noise_level < 40 ? "#16a34a" : station.noise_level < 55 ? "#f59e0b" : station.noise_level < 70 ? "#f97316" : "#dc2626";
      const icon = L.divIcon({className:"",html:`<div style="width:16px;height:16px;border-radius:50%;background:${color};border:3px solid white;box-shadow:0 2px 8px rgba(23,43,77,.35)"></div>`});
      const marker = L.marker([station.latitude,station.longitude],{icon}).addTo(map);
      marker.bindPopup(`<strong>${escapeHtml(station.station_name)}</strong><br>Station ID: ${escapeHtml(station.station_id)}<br>Location: ${escapeHtml(station.location)}<br><b>${station.noise_level} ${escapeHtml(station.unit)}</b><br>Updated: ${escapeHtml(formatTime(station.timestamp))}<br>Source: ${escapeHtml(station.source)}<br><small>REAL measurement</small>`);
      mapMarkers.push(marker);
    });
    list.querySelectorAll("[data-station-id]").forEach((button) => button.addEventListener("click", () => {
      const station = filtered.find((item) => item.station_id === button.dataset.stationId);
      const marker = mapMarkers[filtered.indexOf(station)];
      if (marker) { map.setView(marker.getLatLng(), 13); marker.openPopup(); }
    }));
  }

  async function loadAnalytics() {
    loading();
    try {
      const result = await window.NoiseApi.analytics(state.hours);
      const {stations,readings,unit} = result.data;
      main.innerHTML = `
        <div class="toolbar"><select class="filter-select" id="analyticsRange"><option value="24">Last 24 hours</option><option value="168">Last 7 days</option><option value="720">Last 30 days</option></select><button class="action-button" id="exportCsv">Export CSV</button><button class="action-button" id="printReport">Print Report</button></div>
        ${readings.length ? `<div class="analytics-grid"><section class="card panel"><div class="panel-header"><div><h2>Historical Noise Trends</h2><p>Available measurements · ${escapeHtml(unit)}</p></div></div><div class="chart-wrap"><canvas id="analyticsTrend"></canvas></div></section>
        <section class="card panel"><div class="panel-header"><div><h2>Location Comparison</h2><p>Latest comparable readings</p></div></div><div class="chart-wrap"><canvas id="locationChart"></canvas></div></section>
        <section class="card panel"><div class="panel-header"><div><h2>Noise Distribution &amp; Extremes</h2><p>No fabricated readings</p></div></div><div class="bottom-grid">${extremesTable(stations)}</div></section></div>` : emptyState("Insufficient historical data","There are no timestamped noise readings for the selected period.")}`;
      if (!readings.length) return;
      const grouped = {};
      readings.forEach((reading) => { const key = new Date(reading.timestamp).toLocaleString("en-IN",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"}); grouped[key] = grouped[key] || []; grouped[key].push(reading.noise_level); });
      const labels = Object.keys(grouped).slice(-60);
      makeChart("analyticsTrend",{type:"line",data:{labels,datasets:[{label:`Noise (${unit})`,data:labels.map((key)=>Number((grouped[key].reduce((a,b)=>a+b,0)/grouped[key].length).toFixed(1))),borderColor:"#2563eb",backgroundColor:"rgba(37,99,235,.08)",fill:true,tension:.35,pointRadius:0}]},options:chartOptions()});
      const compared = stations.slice().sort((a,b)=>b.noise_level-a.noise_level).slice(0,12);
      makeChart("locationChart",{type:"bar",data:{labels:compared.map((station)=>station.station_name),datasets:[{label:`Latest ${unit}`,data:compared.map((station)=>station.noise_level),backgroundColor:"#0d9488",borderRadius:5}]},options:{responsive:true,maintainAspectRatio:false,indexAxis:"y",plugins:{legend:{display:false}},scales:{x:{beginAtZero:true,grid:{color:"#eef2f7"}},y:{ticks:{font:{size:8}}}}}});
      document.getElementById("analyticsRange").value = String(state.hours);
      document.getElementById("analyticsRange").addEventListener("change",(event)=>{state.hours=Number(event.target.value);loadAnalytics();});
      document.getElementById("exportCsv").addEventListener("click",()=>exportCsv(readings));
      document.getElementById("printReport").addEventListener("click",()=>window.print());
    } catch (error) { errorState(error); }
  }

  function extremesTable(stations) {
    const highest = stations.slice().sort((a,b)=>b.noise_level-a.noise_level).slice(0,5);
    const lowest = stations.slice().sort((a,b)=>a.noise_level-b.noise_level).slice(0,5);
    const list = (title, items) => `<section><h3 style="font-size:12px">${title}</h3><div class="table-wrap"><table class="data-table"><thead><tr><th>Location</th><th>Reading</th><th>Updated</th></tr></thead><tbody>${items.map((station)=>`<tr><td>${escapeHtml(station.location)}</td><td><strong>${station.noise_level}</strong> dB</td><td>${escapeHtml(formatTime(station.timestamp))}</td></tr>`).join("")}</tbody></table></div></section>`;
    return list("Highest Noise Locations",highest)+list("Lowest Noise Locations",lowest);
  }

  function exportCsv(readings) {
    const rows = [["timestamp","station_id","station_name","location","noise_level","unit","data_classification","source"]];
    readings.forEach((reading) => rows.push([reading.timestamp,reading.station_id,reading.station_name,reading.location,reading.noise_level,reading.unit,reading.data_classification,reading.source]));
    const csv = rows.map((row)=>row.map((value)=>`"${String(value ?? "").replaceAll('"','""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
    const link = document.createElement("a"); link.href=url; link.download=`noisemap-readings-${new Date().toISOString().slice(0,10)}.csv`; link.click(); URL.revokeObjectURL(url);
  }

  async function loadStations() {
    loading();
    try {
      const result = await window.NoiseApi.stations();
      stationsCache = result.data;
      main.innerHTML = `
        <div class="toolbar"><div class="search-box"><input id="stationSearch" placeholder="Search station or location..." aria-label="Search stations"></div><select class="filter-select" id="stationCategory"><option value="all">All categories</option><option value="quiet">Quiet</option><option value="moderate">Moderate</option><option value="high">High</option><option value="critical">Critical</option></select><button class="action-button" id="stationRefresh">Refresh</button></div>
        ${stationsCache.length ? `<div class="card panel"><div class="table-wrap"><table class="data-table"><thead><tr><th>Station ID</th><th>Station Name</th><th>Location</th><th>Latest Reading</th><th>Last Updated</th><th>Status</th><th>Action</th></tr></thead><tbody id="stationTableBody"></tbody></table></div></div><div id="stationDetail"></div>` : emptyState("No monitoring stations are available","No verified station records were returned by the provider.")}`;
      if (!stationsCache.length) return;
      renderStationTable(stationsCache);
      document.getElementById("stationSearch").addEventListener("input", filterStations);
      document.getElementById("stationCategory").addEventListener("change", filterStations);
      document.getElementById("stationRefresh").addEventListener("click", loadStations);
    } catch (error) { errorState(error); }
  }

  function renderStationTable(stations) {
    const body = document.getElementById("stationTableBody");
    body.innerHTML = stations.map((station)=>`<tr><td>${escapeHtml(station.station_id)}</td><td><strong>${escapeHtml(station.station_name)}</strong></td><td>${escapeHtml(station.location)}</td><td>${station.noise_level} dB</td><td>${escapeHtml(formatTime(station.timestamp))}</td><td><span class="status-tag tag-${station.status==="AVAILABLE"?"green":"gray"}">${escapeHtml(station.status)}</span></td><td><button class="action-button station-detail-button" data-id="${escapeHtml(station.station_id)}">View</button></td></tr>`).join("");
    body.querySelectorAll(".station-detail-button").forEach((button)=>button.addEventListener("click",()=>loadStationDetail(button.dataset.id)));
  }

  function filterStations() {
    const query = document.getElementById("stationSearch").value.toLowerCase().trim();
    const category = document.getElementById("stationCategory").value;
    const filtered = stationsCache.filter((station)=>{
      const matchesQuery = `${station.station_name} ${station.location} ${station.station_id}`.toLowerCase().includes(query);
      let matchesCategory = true;
      if(category==="quiet")matchesCategory=station.noise_level<40;
      if(category==="moderate")matchesCategory=station.noise_level>=40&&station.noise_level<55;
      if(category==="high")matchesCategory=station.noise_level>=55&&station.noise_level<70;
      if(category==="critical")matchesCategory=station.noise_level>=70;
      return matchesQuery&&matchesCategory;
    });
    renderStationTable(filtered);
  }

  async function loadStationDetail(id) {
    const detail = document.getElementById("stationDetail");
    detail.innerHTML='<div class="card loading-state">Loading station details...</div>';
    try {
      const [stationResult,historyResult] = await Promise.all([window.NoiseApi.station(id),window.NoiseApi.history(id,24)]);
      const station=stationResult.data;
      const readings=historyResult.data;
      detail.innerHTML=`<div class="detail-grid" style="margin-top:18px"><section class="card detail-card"><div class="panel-header"><div><h2>${escapeHtml(station.station_name)}</h2><p>${escapeHtml(station.station_id)}</p></div></div><div class="detail-row"><span>Location</span><strong>${escapeHtml(station.location)}</strong></div><div class="detail-row"><span>Coordinates</span><strong>${station.latitude??"Unavailable"}, ${station.longitude??"Unavailable"}</strong></div><div class="detail-row"><span>Latest reading</span><strong>${station.noise_level??"—"} ${escapeHtml(station.unit)}</strong></div><div class="detail-row"><span>Source</span><strong>${escapeHtml(station.source)} · REAL</strong></div><div class="detail-row"><span>Last updated</span><strong>${escapeHtml(formatTime(station.timestamp))}</strong></div></section><section class="card panel"><div class="panel-header"><div><h2>24-hour Noise Trend</h2><p>Historical · ${escapeHtml(station.unit)}</p></div></div><div class="chart-wrap"><canvas id="stationTrend"></canvas></div></section></div>`;
      if(readings.length) makeChart("stationTrend",{type:"line",data:{labels:readings.map((reading)=>new Date(reading.timestamp).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"})),datasets:[{label:"dB",data:readings.map((reading)=>reading.noise_level),borderColor:"#0d9488",tension:.35,pointRadius:1}]},options:chartOptions()});
      detail.scrollIntoView({behavior:"smooth",block:"start"});
    } catch(error){ detail.innerHTML=`<div class="card error-state"><h2>Station history unavailable</h2><p>${escapeHtml(error.message)}</p></div>`; }
  }

  async function loadAlerts() {
    loading();
    try {
      const result = await window.NoiseApi.alerts();
      const {thresholds,alerts}=result.data;
      main.innerHTML=`
        <div class="toolbar"><select class="filter-select" id="alertSeverity"><option value="all">All severities</option><option value="Critical">Critical</option><option value="High">High</option></select><div class="search-box"><input id="alertSearch" placeholder="Search location or station..."></div></div>
        <section class="card panel"><div class="panel-header"><div><h2>Alert Configuration</h2><p>Display thresholds; these are not official legal limits</p></div></div><div class="threshold-form"><div class="field"><label>Moderate threshold (dB)</label><input type="number" id="moderateThreshold" value="${thresholds.moderate}" min="0" max="140"></div><div class="field"><label>High threshold (dB)</label><input type="number" id="highThreshold" value="${thresholds.high}" min="0" max="140"></div><div class="field"><label>Critical threshold (dB)</label><input type="number" id="criticalThreshold" value="${thresholds.critical}" min="0" max="140"></div></div><button class="primary-button" id="saveThresholds" style="margin-top:12px">Save thresholds</button></section>
        <section class="card panel" style="margin-top:18px"><div class="panel-header"><div><h2>Recent Alerts</h2><p>Generated from available Reclaim Chennai readings</p></div></div>${alerts.length?`<div class="table-wrap"><table class="data-table"><thead><tr><th>Alert ID</th><th>Location</th><th>Station</th><th>Reading</th><th>Threshold</th><th>Severity</th><th>Timestamp</th><th>Status</th></tr></thead><tbody id="alertTableBody"></tbody></table></div>`:`<div class="empty-state" style="min-height:180px"><div><div class="empty-icon">♢</div><h2>No alerts generated</h2><p>There are no available readings crossing the configured high threshold.</p></div></div>`}</section>`;
      if(alerts.length){
        const render=(items)=>{
          document.getElementById("alertTableBody").innerHTML=items.map((alert)=>`<tr><td>${escapeHtml(alert.alert_id)}</td><td>${escapeHtml(alert.location)}</td><td>${escapeHtml(alert.station)}</td><td><strong>${alert.measured_noise}</strong> dB</td><td>${alert.threshold} dB</td><td><span class="status-tag tag-${alert.severity==="Critical"?"red":"orange"}">${escapeHtml(alert.severity)}</span></td><td>${escapeHtml(formatTime(alert.timestamp))}</td><td><span class="status-tag tag-blue">${escapeHtml(alert.status)}</span></td></tr>`).join("");
        };
        render(alerts);
        const filter=()=>{
          const severity=document.getElementById("alertSeverity").value;
          const query=document.getElementById("alertSearch").value.toLowerCase();
          render(alerts.filter((alert)=>(severity==="all"||alert.severity===severity)&&`${alert.location} ${alert.station}`.toLowerCase().includes(query)));
        };
        document.getElementById("alertSeverity").addEventListener("change",filter);
        document.getElementById("alertSearch").addEventListener("input",filter);
      }
      document.getElementById("saveThresholds").addEventListener("click",async()=>{
        const payload={moderate:Number(document.getElementById("moderateThreshold").value),high:Number(document.getElementById("highThreshold").value),critical:Number(document.getElementById("criticalThreshold").value)};
        try{await window.NoiseApi.saveThresholds(payload);showToast("Alert thresholds updated");loadAlerts();}catch(error){showToast(error.message);}
      });
    } catch(error){errorState(error);}
  }

  async function loadSources() {
    loading();
    let status="Unavailable",lastUpdate="Unavailable";
    try{
      const health=await window.NoiseApi.health();
      status=health.data.external_source.status==="CONNECTED"?"Connected":"Unavailable";
      lastUpdate=health.data.timestamp?formatTime(health.data.timestamp):"Unavailable";
    }catch(error){/* Leave provider unavailable */ }
    main.innerHTML=`
      <div class="source-grid">
        <section class="card source-card"><div class="source-icon">RC</div><h3>Reclaim Chennai</h3><p>Public Chennai environmental station network exposing station readings and historical metrics.</p><div class="status-tag ${status==="Connected"?"tag-green":"tag-gray"}">${status}</div><p><strong>Data type:</strong> REAL<br><strong>Metrics:</strong> Noise<br><strong>Unit:</strong> dB<br><strong>Last API check:</strong> ${escapeHtml(lastUpdate)}</p><p><a href="https://pol.reclaimchennai.city/" target="_blank" rel="noopener">Source website ↗</a></p></section>
        <section class="card source-card"><div class="source-icon">NC</div><h3>NoiseCapture</h3><p>A public participatory noise dataset. This project is not assuming an accessible machine-readable endpoint until the response is independently verified.</p><div class="status-tag tag-gray">Not connected</div><p><strong>Data type:</strong> UNAVAILABLE<br><strong>Source:</strong> <a href="https://noise-planet.org/map_noisecapture/" target="_blank" rel="noopener">NoiseCapture</a></p></section>
        <section class="card source-card"><div class="source-icon">SC</div><h3>Sensor.Community</h3><p>Community sensor network. It is not presented as noise data unless a verified noise endpoint and reading unit are confirmed.</p><div class="status-tag tag-gray">Not connected</div><p><strong>Data type:</strong> UNAVAILABLE<br><strong>Source:</strong> <a href="https://sensor.community/" target="_blank" rel="noopener">Sensor.Community</a></p></section>
      </div>
      <section class="card panel" style="margin-top:18px"><div class="panel-header"><div><h2>Data classification</h2><p>Visible labels protect data accuracy</p></div></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Label</th><th>Meaning</th></tr></thead><tbody><tr><td><span class="status-tag tag-green">REAL</span></td><td>Received from an actual monitoring source.</td></tr><tr><td><span class="status-tag tag-blue">HISTORICAL</span></td><td>Previously collected timestamped measurement.</td></tr><tr><td><span class="status-tag tag-yellow">SIMULATED</span></td><td>Artificial demonstration data only, never used as real production data.</td></tr><tr><td><span class="status-tag tag-gray">UNAVAILABLE</span></td><td>No accessible verified data currently exists.</td></tr></tbody></table></div></section>`;
  }

  function loadAbout() {
    main.innerHTML=`
      <section class="about-hero"><h2>Hear the City. Measure the Noise. Improve the Future.</h2><p>NoiseMap is a smart urban environmental monitoring and intelligence platform for Chennai.</p></section>
      <div class="about-grid">
        <section class="card panel"><h2>Problem Statement</h2><p>Urban noise information is fragmented and difficult for residents to understand. NoiseMap provides an accessible interface for verified measurements, locations and trends.</p></section>
        <section class="card panel"><h2>Project Objectives</h2><p>Monitor available readings, visualize locations, identify elevated noise areas, analyze timestamped trends and establish a foundation for future IoT sensor integration.</p></section>
        <section class="card panel"><h2>How NoiseMap Works</h2><div class="workflow"><span>Noise Sensors / Providers</span><b>→</b><span>Data Collection</span><b>→</b><span>Backend API</span><b>→</b><span>Processing</span><b>→</b><span>Dashboard</span></div></section>
        <section class="card panel"><h2>Technology Stack</h2><p>HTML, CSS, Vanilla JavaScript, Node.js, Express.js, Fetch API, Chart.js, Leaflet.js, OpenStreetMap and SQLite-ready modular provider architecture.</p></section>
        <section class="card panel"><h2>Future Scope</h2><p>Real-time IoT sensors, wider station coverage, persistent alerts, predictive analysis, mobile applications and city-wide environmental monitoring.</p></section>
        <section class="card panel"><h2>Project Identity</h2><p><strong>NoiseMap</strong><br>Smart Urban Noise Pollution Monitoring and Intelligence Platform<br><small>Chennai, Tamil Nadu, India</small></p></section>
      </div>`;
  }

  function showToast(message) {
    const region=document.getElementById("toastRegion");
    const toast=document.createElement("div");toast.className="toast";toast.textContent=message;region.appendChild(toast);
    setTimeout(()=>toast.remove(),3000);
  }

  async function checkHealth() {
    try {
      const health=await window.NoiseApi.health();
      const dot=document.getElementById("sidebarConnectionDot");
      const label=document.getElementById("sidebarConnection");
      dot.className="status-dot "+(health.data.external_source.status==="CONNECTED"?"online":"offline");
      label.textContent=health.data.external_source.status==="CONNECTED"?"API Connected":"API Unavailable";
      document.getElementById("lastUpdated").textContent=formatTime(health.data.timestamp);
    } catch(error) {
      document.getElementById("sidebarConnectionDot").className="status-dot offline";
      document.getElementById("sidebarConnection").textContent="API Unavailable";
    }
  }

  function route() {
    destroyCharts();
    if (map) { map.remove(); map=null; }
    const basePath = new URL(document.baseURI).pathname.replace(/\/+$/, "");
    let path = window.location.pathname.slice(basePath.length) || "/";
    if (path.endsWith("/") && path !== "/") path = path.slice(0, -1);
    const config=pages[path]||pages["/"];
    state.page=config[0];
    document.getElementById("pageTitle").textContent=config[1];
    document.getElementById("breadcrumbParent").textContent=config[2];
    document.getElementById("breadcrumbCurrent").textContent=config[3];
    document.querySelectorAll(".nav-menu a").forEach((link)=>link.classList.toggle("active",link.dataset.page===state.page));
    if(state.page==="dashboard")loadDashboard();
    if(state.page==="map")loadMap();
    if(state.page==="analytics")loadAnalytics();
    if(state.page==="stations")loadStations();
    if(state.page==="alerts")loadAlerts();
    if(state.page==="sources")loadSources();
    if(state.page==="about")loadAbout();
  }

  document.querySelectorAll(".nav-menu a").forEach((link)=>link.addEventListener("click",(event)=>{
    event.preventDefault();history.pushState({}, "", link.href);route();closeMenu();
  }));
  window.addEventListener("popstate",route);
  document.getElementById("menuButton").addEventListener("click",()=>{document.getElementById("sidebar").classList.toggle("open");document.getElementById("sidebarOverlay").classList.toggle("open");});
  document.getElementById("sidebarOverlay").addEventListener("click",closeMenu);
  document.getElementById("refreshButton").addEventListener("click",()=>{checkHealth();route();showToast("Data refreshed");});
  document.getElementById("notificationButton").addEventListener("click",()=>{history.pushState({}, "", new URL("alerts/", document.baseURI));route();});
  function closeMenu(){document.getElementById("sidebar").classList.remove("open");document.getElementById("sidebarOverlay").classList.remove("open");}

  checkHealth();
  route();
})();
