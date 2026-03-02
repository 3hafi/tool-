const map = L.map('map').setView([20, 0], 2);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors',
}).addTo(map);

const quakeLayer = L.layerGroup().addTo(map);
const fireLayer = L.layerGroup().addTo(map);

const state = {
  quakes: [],
  fires: [],
  news: [],
  minMag: 2.5,
  maxFires: 700,
};

function clearLayer(layer) {
  layer.clearLayers();
}

async function loadEarthquakes() {
  const res = await fetch('/api/earthquakes');
  if (!res.ok) throw new Error('Failed earthquakes API');
  const data = await res.json();
  state.quakes = data.features || [];
}

async function loadFires() {
  const res = await fetch('/api/fires');
  if (!res.ok) throw new Error('Failed fires API');
  const data = await res.json();
  state.fires = data.features || [];
}

async function loadNews() {
  const newsList = document.getElementById('newsList');
  const res = await fetch('/api/news');
  if (!res.ok) {
    newsList.innerHTML = '<li>News source is unavailable right now.</li>';
    state.news = [];
    return;
  }
  const data = await res.json();
  state.news = data.items || [];
  newsList.innerHTML = '';
  state.news.slice(0, 10).forEach((item) => {
    const li = document.createElement('li');
    li.innerHTML = `<a href="${item.link}" target="_blank" rel="noreferrer">${item.title}</a>`;
    newsList.appendChild(li);
  });
}

function drawOverlays() {
  clearLayer(quakeLayer);
  clearLayer(fireLayer);

  state.quakes
    .filter((f) => (f.properties?.mag ?? 0) >= state.minMag)
    .forEach((f) => {
      const [lng, lat, depth] = f.geometry.coordinates;
      const mag = f.properties.mag ?? 0;
      L.circleMarker([lat, lng], {
        radius: Math.max(4, mag * 2.5),
        color: '#ff4d4d',
        fillOpacity: 0.65,
      })
        .bindPopup(`<strong>${f.properties.place || 'Unknown location'}</strong><br/>Magnitude: ${mag}<br/>Depth: ${depth} km`)
        .addTo(quakeLayer);
    });

  state.fires.slice(0, state.maxFires).forEach((f) => {
    const [lng, lat] = f.geometry.coordinates;
    L.circleMarker([lat, lng], {
      radius: 3,
      color: '#ffa500',
      fillOpacity: 0.5,
    })
      .bindPopup(`<strong>Thermal anomaly</strong><br/>${lat.toFixed(2)}, ${lng.toFixed(2)}`)
      .addTo(fireLayer);
  });
}

function renderTimeline() {
  const timelineList = document.getElementById('timelineList');
  const quakeEvents = state.quakes.slice(0, 25).map((q) => ({
    type: 'quake',
    time: q.properties?.time || 0,
    title: `M${q.properties?.mag ?? 0} · ${q.properties?.place || 'Unknown'}`,
  }));
  const fireEvents = state.fires.slice(0, 25).map((f, i) => ({
    type: 'fire',
    time: Date.now() - i * 60000,
    title: `Thermal anomaly · ${f.geometry.coordinates[1].toFixed(2)}, ${f.geometry.coordinates[0].toFixed(2)}`,
  }));
  const newsEvents = state.news.slice(0, 25).map((n, i) => ({
    type: 'news',
    time: Date.parse(n.pubDate || '') || Date.now() - i * 60000,
    title: n.title,
    link: n.link,
  }));

  const merged = [...quakeEvents, ...fireEvents, ...newsEvents]
    .sort((a, b) => b.time - a.time)
    .slice(0, 20);

  timelineList.innerHTML = '';
  merged.forEach((event) => {
    const li = document.createElement('li');
    const timeStr = new Date(event.time).toLocaleString();
    if (event.link) {
      li.innerHTML = `<strong>[${event.type}]</strong> ${timeStr} — <a href="${event.link}" target="_blank" rel="noreferrer">${event.title}</a>`;
    } else {
      li.textContent = `[${event.type}] ${timeStr} — ${event.title}`;
    }
    timelineList.appendChild(li);
  });
}

async function loadStatus() {
  const statusList = document.getElementById('statusList');
  const res = await fetch('/api/status');
  const status = await res.json();
  statusList.innerHTML = '';
  Object.entries(status).forEach(([name, info]) => {
    const li = document.createElement('li');
    const mark = info.ok === true ? '🟢' : info.ok === false ? '🔴' : '⚪';
    li.textContent = `${mark} ${name}: ${info.ok === null ? 'not checked yet' : info.ok ? 'ok' : 'degraded'} | last: ${info.lastChecked || 'n/a'}${info.error ? ` | ${info.error}` : ''}`;
    statusList.appendChild(li);
  });
}

async function geocode(query) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
  const res = await fetch(url);
  const data = await res.json();
  if (data.length) {
    const { lat, lon, display_name } = data[0];
    map.setView([Number(lat), Number(lon)], 10);
    L.marker([Number(lat), Number(lon)]).addTo(map).bindPopup(display_name).openPopup();
  }
}

document.getElementById('searchBtn').addEventListener('click', () => {
  const q = document.getElementById('searchInput').value.trim();
  if (q) geocode(q);
});

document.getElementById('searchInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('searchBtn').click();
});

document.getElementById('applyFiltersBtn').addEventListener('click', () => {
  state.minMag = Number(document.getElementById('minMag').value || 0);
  state.maxFires = Number(document.getElementById('maxFires').value || 700);
  drawOverlays();
  renderTimeline();
});

document.getElementById('refreshStatusBtn').addEventListener('click', () => {
  loadStatus();
});

const cameras = [
  { title: 'Times Square Live', embed: 'https://www.youtube.com/embed/1-iS7LArMPA', source: 'YouTube' },
  { title: 'Tokyo Shibuya Crossing', embed: 'https://www.youtube.com/embed/6DP6N2hMZRE', source: 'YouTube' },
  { title: 'Earth from ISS', embed: 'https://www.youtube.com/embed/P9C25Un7xaM', source: 'YouTube/NASA' },
];

const cameraGrid = document.getElementById('cameraGrid');
cameras.forEach((cam) => {
  const wrap = document.createElement('article');
  wrap.className = 'camera';
  wrap.innerHTML = `
    <h3>${cam.title}</h3>
    <iframe src="${cam.embed}" title="${cam.title}" loading="lazy" allowfullscreen></iframe>
    <p class="muted">Source: ${cam.source}</p>
  `;
  cameraGrid.appendChild(wrap);
});

async function init() {
  try {
    await Promise.all([loadEarthquakes(), loadFires(), loadNews()]);
    drawOverlays();
    renderTimeline();
  } catch {
    console.warn('One or more feeds failed to load');
  }
  await loadStatus();
  setInterval(loadStatus, 30000);
}

init();
