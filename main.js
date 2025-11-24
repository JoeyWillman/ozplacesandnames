// -------------------------
// Map setup
// -------------------------

const INITIAL_CENTER = [43.38, -87.95];
const INITIAL_ZOOM = 11;

const map = L.map("map").setView(INITIAL_CENTER, INITIAL_ZOOM);

// Leave some space for the header/navbar when panning popups
const POPUP_TOP_PADDING = 80; // tweak this if your header is taller/shorter

// Clean Carto Positron basemap
L.tileLayer(
  "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
  {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
  }
).addTo(map);

// Files
const CSV_URL = "ozaukeeplaces.csv";
const PHOTO_BASE_PATH = "assets/";

const markerGroup = L.featureGroup().addTo(map);

// -------------------------
// Helpers
// -------------------------

// Cleans numeric fields like:
// "43.41429761652327," → 43.4142976165
// "−87.944578" (unicode minus) → -87.944578
function cleanNumber(value) {
  if (value === null || value === undefined) return null;
  let v = String(value).trim();

  // Replace unicode minus with normal minus
  v = v.replace("−", "-");

  // Remove trailing commas
  v = v.replace(/,$/, "");

  const num = parseFloat(v);
  return Number.isFinite(num) ? num : null;
}

// Clean photo names:
// "portwashington,jpg" → "portwashington.jpg"
function cleanPhotoName(str) {
  if (!str) return "";
  return str.replace(",", ".").trim();
}

// Escape popup text safely
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, function (s) {
    const entityMap = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };
    return entityMap[s];
  });
}

// -------------------------
// Load CSV
// -------------------------

Papa.parse(CSV_URL, {
  header: true,
  download: true,
  skipEmptyLines: true,

  complete: (results) => {
    const rows = results.data || [];

    rows.forEach((row, idx) => {
      const name = (row.Name || "").trim();
      const type = (row.Type || "").trim();
      const note = (row.Note || "").trim();

      const lat = cleanNumber(row.Lat);
      const lon = cleanNumber(row.Lon);
      const photo = cleanPhotoName(row.Photo || "");

      // Skip rows with missing coordinates
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
        console.warn(`Skipping row ${idx + 1}: invalid coordinates`, row);
        return;
      }

      // -------------------------------
      // ICON LOGIC
      // -------------------------------
      const isUninc =
        type.toLowerCase().includes("uninc") ||
        type.toLowerCase().includes("unincorporated");

      const icon = L.divIcon({
        className: "custom-div-icon",
        html: `<div class="${isUninc ? "uninc-icon" : "city-icon"}"></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11]
      });

      const marker = L.marker([lat, lon], { icon }).addTo(markerGroup);

      // -------------------------------
      // POPUP CONTENT
      // -------------------------------
      let html = `<h3>${escapeHtml(name)}</h3>`;

      if (type) {
        html += `<div class="place-type-pill">${escapeHtml(type)}</div>`;
      }

      if (note) {
        html += `<p>${escapeHtml(note)}</p>`;
      }

      if (photo) {
        html += `<img class="popup-photo" src="${PHOTO_BASE_PATH}${photo}" alt="${escapeHtml(
          name
        )} image">`;
      }

      // Bind popup with extra padding so it isn't hidden by the header
      marker.bindPopup(html, {
        autoPan: true,
        autoPanPaddingTopLeft: L.point(0, POPUP_TOP_PADDING),
        autoPanPaddingBottomRight: L.point(0, 20)
      });

      // -------------------------------
      // LABEL (Tooltip)
      // -------------------------------
      if (name) {
        marker.bindTooltip(escapeHtml(name), {
          direction: "top",
          offset: [0, -10],
          permanent: true, // set to false if you want labels only on hover
          className: "place-label-tooltip"
        });
      }

      // -------------------------------
      // INTERACTIVITY
      // -------------------------------

      // Grow marker + stronger shadow on hover
      marker.on("mouseover", (e) => {
        const el = e.target.getElement();
        if (el) el.classList.add("marker-hover");
      });

      marker.on("mouseout", (e) => {
        const el = e.target.getElement();
        if (el) el.classList.remove("marker-hover");
      });

      // On click: zoom in a bit & center
      marker.on("click", () => {
        const targetZoom = Math.max(map.getZoom(), 12);
        map.setView([lat, lon], targetZoom, {
          animate: true,
          duration: 0.5
        });
      });
    });

    // Fit map to markers
    if (markerGroup.getLayers().length > 0) {
      map.fitBounds(markerGroup.getBounds(), { padding: [40, 40] });
    }
  },

  error: (err) => {
    console.error("Error loading CSV:", err);
  }
});
