// Helpers
function fillDatalist(id, values) {
  const list = document.getElementById(id);
  if (!list) return;
  list.innerHTML = values.map(v => `<option value="${escapeHtml(v)}"></option>`).join("");
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function setVisible(id, visible) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.toggle("d-none", !visible);
}

function setDisabled(id, disabled) {
  const el = document.getElementById(id);
  if (!el) return;
  el.disabled = !!disabled;
}

function setButtonLoading(btnId, spinnerId, loading) {
  setDisabled(btnId, loading);
  setVisible(spinnerId, loading);
}

function setStopsLoading(loading) {
  const badge = document.getElementById("regionLoadingBadge");
  if (!badge) return;
  badge.style.display = loading ? "inline-flex" : "none";
}

function setBusesLoading(loading) {
  setVisible("busesSkeleton", loading);
}

function setArrivalsLoading(loading) {
  setVisible("arrivalsSkeleton", loading);
  setVisible("arrivalsBadge", loading);

  setVisible("directionFill", loading);
  setVisible("arrivalsList", !loading);
}

function showLoader() {
  setVisible("globalLoader", true);
}

function hideLoader() {
  setVisible("globalLoader", false);
}

function debounce(fn, ms = 450) {
  let t = null;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

function isRegionValid(value) {
  const v = String(value || "").trim().toLowerCase();
  if (!v) return false;
  const list = document.getElementById("regionsList");
  if (!list) return true;
  return Array.from(list.options).some(o => String(o.value).trim().toLowerCase() === v);
}

function uiStartArrivalsLoading() {
  const list = document.getElementById("arrivalsList");
  if (list) list.innerHTML = "";
  setArrivalsLoading(true);
}

function uiStopArrivalsLoading() {
  setArrivalsLoading(false);
}



// busses skeletons
function setBusesHint(text) {
  const el = document.getElementById("busesHint");
  if (el) el.textContent = text || "";
}

function clearBusesUI() {
  const wrap = document.getElementById("busesWrap");
  if (wrap) wrap.innerHTML = "";
  const badge = document.getElementById("currentStopBadge");
  if (badge) badge.textContent = "";
}

function renderBusSkeletons(count = 10) {
  const wrap = document.getElementById("busesWrap");
  if (!wrap) return;

  wrap.innerHTML = "";

  for (let i = 0; i < count; i++) {
    const b = document.createElement("button");
    b.className = "bus-skeleton bus-btn btn btn-outline-dark btn-sm";
    b.innerHTML = "&nbsp;";
    b.disabled = true;
    wrap.appendChild(b);
  }
}


function renderEmptyBusesState() {
  setBusesHint("Selles peatuses busse ei leitud.");
}

// State
let cachedStops = [];
let selectedStopId = null;
let selectedRegion = "";
let lastBusesStopId = null;
let lastArrivalsKey = null;
let arrivalsRequestId = 0;



// UI reset
function uiClearAll() {
  selectedRegion = "";
  cachedStops = [];
  selectedStopId = null;
  lastBusesStopId = null;


  const regionInput = document.getElementById("regionInput");
  const stopInput = document.getElementById("stopInput");
  if (regionInput) regionInput.value = "";
  if (stopInput) stopInput.value = "";

  const stopsList = document.getElementById("stopsList");
  if (stopsList) stopsList.innerHTML = "";

  uiSetStopEnabled(false);

  const busesWrap = document.getElementById("busesWrap");
  if (busesWrap) busesWrap.innerHTML = "";

  const busesHint = document.getElementById("busesHint");
  if (busesHint) busesHint.textContent = "";

  const currentStopBadge = document.getElementById("currentStopBadge");
  if (currentStopBadge) currentStopBadge.textContent = "";

  const directionInfo = document.getElementById("directionInfo");
  if (directionInfo) directionInfo.textContent = "";

  const arrivalsList = document.getElementById("arrivalsList");
  if (arrivalsList) arrivalsList.innerHTML = "";

  const arrivalsHint = document.getElementById("arrivalsHint");
  if (arrivalsHint) arrivalsHint.textContent = "";

  setBusesLoading(false);
  setArrivalsLoading(false);
  setStopsLoading(false);
}

function uiClearResults() {
  const busesWrap = document.getElementById("busesWrap");
  if (busesWrap) busesWrap.innerHTML = "";

  const busesHint = document.getElementById("busesHint");
  if (busesHint) busesHint.textContent = "";

  const currentStopBadge = document.getElementById("currentStopBadge");
  if (currentStopBadge) currentStopBadge.textContent = "";

  const directionInfo = document.getElementById("directionInfo");
  if (directionInfo) directionInfo.textContent = "";

  const arrivalsList = document.getElementById("arrivalsList");
  if (arrivalsList) arrivalsList.innerHTML = "";

  const arrivalsHint = document.getElementById("arrivalsHint");
  if (arrivalsHint) arrivalsHint.textContent = "";

  lastArrivalsKey = null;
  arrivalsRequestId += 1;


  setBusesLoading(false);
  setArrivalsLoading(false);
}

function uiClearStopRelated() {
  selectedStopId = null;
  lastBusesStopId = null;


  const stopInput = document.getElementById("stopInput");
  if (stopInput) stopInput.value = "";

  uiClearResults();
}

function uiResetStopsForNewRegion() {
  selectedStopId = null;
  cachedStops = [];

  const stopInput = document.getElementById("stopInput");
  if (stopInput) stopInput.value = "";

  const stopsList = document.getElementById("stopsList");
  if (stopsList) stopsList.innerHTML = "";

  uiSetStopEnabled(false);
  uiClearResults();
}

function uiSetStopEnabled(enabled) {
  const stopInput = document.getElementById("stopInput");
  if (stopInput) stopInput.disabled = !enabled;

  setDisabled("loadBusesBtn", true);
}


// Stop resolving
function makeStopLabel(s) {
  return s.stop_name || "";
}

function resolveStopId() {
  const raw = document.getElementById("stopInput")?.value?.trim();
  if (!raw) return null;

  const hit = cachedStops.find(s => String(s.stop_name || "").toLowerCase() === raw.toLowerCase());
  if (hit) return Number(hit.stop_id);

  return null;
}

function setStopsDatalist(stops) {
  cachedStops = stops || [];
  const labels = cachedStops.map(makeStopLabel);
  fillDatalist("stopsList", labels);
}

// regions & stops
function loadRegions() {
  showLoader();
  return request({ url: "/api/regions", method: "GET" })
    .then(regions => fillDatalist("regionsList", regions))
    .catch(err => {
      console.error(err);
      window.location.href = "/error";
    })
    .finally(() => {
      hideLoader();
    });
}

function loadStopsByRegion(region, { autoPickStopId } = {}) {
  const normalized = String(region || "").trim();
  if (!normalized) return Promise.reject(new Error("Region required"));

  selectedRegion = normalized;
  uiClearStopRelated();

  setStopsLoading(true);
  uiSetStopEnabled(false);
  setStopsDatalist([]);

  const busesHint = document.getElementById("busesHint");
  if (busesHint) busesHint.textContent = "";

  return request({
    url: "/api/stops",
    method: "POST",
    data: { region: normalized }
  })
    .then(stops => {
      setStopsDatalist(stops);

      const hasStops = !!(stops && stops.length);
      uiSetStopEnabled(hasStops);

      if (!hasStops) {
        if (busesHint) busesHint.textContent = "No stops in this region.";
        setDisabled("loadBusesBtn", true);
      }

      if (Number.isFinite(autoPickStopId)) {
        const hit = cachedStops.find(s => Number(s.stop_id) === Number(autoPickStopId));
        if (hit) {
          selectedStopId = Number(hit.stop_id);
          const stopInput = document.getElementById("stopInput");
          if (stopInput) stopInput.value = makeStopLabel(hit);
          const badge = document.getElementById("currentStopBadge");
          if (badge) badge.textContent = hit.stop_name || "";
        }
      }

      return stops;
    })
    .catch(err => {
      console.error(err);
      window.location.href = "/error";
    })
    .finally(() => {
      setStopsLoading(false);
    });
}

// buses
function renderBuses(busNumbers) {
  const wrap = document.getElementById("busesWrap");
  if (!wrap) return;

  wrap.innerHTML = "";

  if (!busNumbers || busNumbers.length === 0) {
    renderEmptyBusesState();
    setBusesHint("Selles peatuses busse ei leitud.");
    return;
  }

  setBusesHint("Järgmiste saabumiste vaatamiseks vali bussi number.");

  for (const num of busNumbers) {
    const b = document.createElement("button");
    b.className = "btn btn-outline-dark btn-sm";
    b.textContent = num;
    b.addEventListener("click", () => loadArrivals(num));
    wrap.appendChild(b);
  }
}


function loadBuses() {
  const stopId = resolveStopId();
  if (!Number.isFinite(stopId)) {
    alert("Choose a stop from the list.");
    return;
  }

  if (Number.isFinite(lastBusesStopId) && lastBusesStopId === stopId) {
    return;
  }

  if (!Number.isFinite(stopId)) return;

  if (lastBusesStopId === stopId) return;
  lastBusesStopId = stopId;

  setBusesHint("Laen busside nimekirja…");
  renderBusSkeletons(5)

  lastArrivalsKey = null;
  arrivalsRequestId += 1;
  uiStopArrivalsLoading();

  lastBusesStopId = stopId;
  selectedStopId = stopId;

  const hit = cachedStops.find(s => Number(s.stop_id) === stopId);
  document.getElementById("currentStopBadge").textContent = hit?.stop_name || "Selected stop";

  document.getElementById("directionInfo").textContent = "";
  document.getElementById("arrivalsList").innerHTML = "";
  document.getElementById("arrivalsHint").textContent = "";

  setBusesLoading(true);
  showLoader();
  setButtonLoading("loadBusesBtn", "busesBtnSpinner", true);

  return request({
    url: "/api/buses",
    method: "POST",
    data: { stopId }
  })
    .then(buses => {
      renderBuses(buses);
    })
    .catch(err => {
      lastBusesStopId = null;
      console.error(err);
      window.location.href = "/error";
    })
    .finally(() => {
      setBusesLoading(false);
      setButtonLoading("loadBusesBtn", "busesBtnSpinner", false);
      hideLoader();
    });
}

// arrivals
function formatArrival(a) {
  const suffix = a.dayOffset > 0 ? " (tomorrow)" : "";
  return `${a.time}${suffix}`;
}

function renderDirections(directions) {
  const el = document.getElementById("directionInfo");
  if (!el) return;

  if (!directions || directions.length === 0) {
    el.textContent = "";
    return;
  }

  const uniq = [];
  const seen = new Set();

  for (const d of directions) {
    const code = d.direction_code ?? "";
    const head = d.trip_headsign ?? "";
    const key = `${code}|${head}`;
    if (!seen.has(key)) {
      seen.add(key);
      uniq.push({ code, head });
    }
  }

  const parts = uniq.slice(0, 4).map(x => {
    const c = x.code !== "" ? `dir ${x.code}` : "dir ?";
    const h = x.head ? `→ ${x.head}` : "";
    return `${c} ${h}`.trim();
  });

  el.textContent = parts.length ? `Suuna teave: ${parts.join(" • ")}` : "";
}

function loadArrivals(routeShortName) {
  if (!Number.isFinite(selectedStopId)) {
    alert("Valige kõigepealt peatus");
    return;
  }

  const key = `${selectedStopId}|${routeShortName}`;
  if (lastArrivalsKey === key) return;

  lastArrivalsKey = key;
  const reqId = ++arrivalsRequestId;

  uiStartArrivalsLoading();
  setArrivalsLoading(true);

  const arrivalsHint = document.getElementById("arrivalsHint");
  if (arrivalsHint) arrivalsHint.textContent = "";

  return request({
    url: "/api/arrivals",
    method: "POST",
    data: { stopId: selectedStopId, routeShortName }
  })
    .then(data => {
      if (reqId !== arrivalsRequestId) return;

      renderDirections(data.directions);

      const list = document.getElementById("arrivalsList");
      if (!list) return;

      list.innerHTML = "";

      const arr = data.arrivals || [];
      if (arr.length === 0) {
        const li = document.createElement("li");
        li.className = "list-group-item";
        li.textContent = "Saabumisi ei leitud";
        list.appendChild(li);
        return;
      }

      for (const a of arr) {
        const li = document.createElement("li");
        li.className = "list-group-item d-flex justify-content-between align-items-center";
        li.innerHTML =
          `<span>Buss ${escapeHtml(routeShortName)}</span>` +
          `<span class="badge text-bg-light">${escapeHtml(formatArrival(a))}</span>`;
        list.appendChild(li);
      }
    })
    .catch(err => {
      if (reqId !== arrivalsRequestId) return;
      lastArrivalsKey = null;
      console.error(err);
      alert("Saabumiste laadimine ebaõnnestus");
    })
    .finally(() => {
      if (reqId !== arrivalsRequestId) return;
      uiStopArrivalsLoading();
    });
}


// nearest stop
function autoDetectNearest() {
  if (!navigator.geolocation) return Promise.resolve();

  showLoader();
  setDisabled("nearestBtn", true);

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;

        request({
          url: `/api/nearest-stop?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`,
          method: "GET"
        })
          .then(nearest => {
            if (!nearest || !nearest.stop_area) return;

            const regionInput = document.getElementById("regionInput");
            if (regionInput) regionInput.value = nearest.stop_area;

            return loadStopsByRegion(nearest.stop_area, { autoPickStopId: Number(nearest.stop_id) })
              .then(() => loadBuses());
          })
          .catch(err => console.error(err))
          .finally(() => {
            setDisabled("nearestBtn", false);
            hideLoader();
            resolve();
          });
      },
      () => {
        setDisabled("nearestBtn", false);
        hideLoader();
        resolve();
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  });
}

// auto-load
document.addEventListener("DOMContentLoaded", () => {
  uiClearAll();

  loadRegions().then(() => {
    autoDetectNearest();
  });

  document.getElementById("clearBtn").addEventListener("click", uiClearAll);

  document.getElementById("nearestBtn")?.addEventListener("click", () => {
    autoDetectNearest();
  });

  const regionInput = document.getElementById("regionInput");
  const stopInput = document.getElementById("stopInput");

  let regionDebounce = null;

  regionInput.addEventListener("input", () => {
    const v = regionInput.value.trim();

    if (v !== selectedRegion) {
      lastBusesStopId = null;
      uiResetStopsForNewRegion();
    }

    clearTimeout(regionDebounce);

    if (!v) {
      selectedRegion = "";
      return;
    }

    regionDebounce = setTimeout(() => {
      if (v === selectedRegion) return;
      selectedRegion = v;
      loadStopsByRegion(v);
    }, 350);
  });

  regionInput.addEventListener("change", () => {
    const v = regionInput.value.trim();
    if (!v) {
      uiClearAll();
      return;
    }
    if (v !== selectedRegion) {
      selectedRegion = v;
      uiResetStopsForNewRegion();
      loadStopsByRegion(v);
    }
  });

stopInput.addEventListener("input", () => {
  const stopId = resolveStopId();

  selectedStopId = Number.isFinite(stopId) ? stopId : null;

  setDisabled("loadBusesBtn", !Number.isFinite(stopId));

  if (!Number.isFinite(stopId)) {
    lastBusesStopId = null;
    uiClearResults();
  }
});

stopInput.addEventListener("change", () => {
  const stopId = resolveStopId();

  selectedStopId = Number.isFinite(stopId) ? stopId : null;

  setDisabled("loadBusesBtn", !Number.isFinite(stopId));

  if (!Number.isFinite(stopId)) {
    lastBusesStopId = null;
    uiClearResults();
  }
});




  document.getElementById("loadBusesBtn").addEventListener("click", loadBuses);
});
