const TEAM_COLORS = {
  MERC: "var(--team-merc)",
  FERR: "var(--team-ferr)",
  MCL: "var(--team-mcl)",
  RBR: "var(--team-rbr)",
  RB: "var(--team-rb)",
  ALP: "var(--team-alp)",
  HAAS: "var(--team-haas)",
  AUDI: "var(--team-audi)",
  WIL: "var(--team-wil)",
  AMR: "var(--team-amr)",
  CAD: "var(--team-cad)",
};

let currentSelectedEventName = "";
let currentStandingsMode = "drivers";
let nextRaceTargetDate = null;
let countdownTimerInterval = null;
let globalDriversData = [];

function switchStandingsType(type) {
  currentStandingsMode = type;
  document
    .getElementById("tabDrivers")
    .classList.toggle("active", type === "drivers");
  document
    .getElementById("tabConstructors")
    .classList.toggle("active", type === "constructors");
  loadStandings();
}

async function loadStandings() {
  const container = document.getElementById("standingsContainer");
  if (!container) return;

  container.innerHTML = `<div style="padding: 16px; text-align: center; color: var(--f1-text-muted); font-size: 0.8rem;">Loading ${currentStandingsMode} standings...</div>`;

  try {
    const res = await fetch(
      `/api/standings?season=2026&type=${currentStandingsMode}`
    );
    const data = await res.json();
    const standingsList = Array.isArray(data)
      ? data
      : data.standings || data.data || [];

    if (!standingsList.length) {
      container.innerHTML = `<div style="padding: 12px; color: var(--f1-text-muted); font-size: 0.8rem; text-align: center;">No standings data available</div>`;
      return;
    }

    if (currentStandingsMode === "drivers") {
      globalDriversData = standingsList;
    }

    if (currentStandingsMode === "constructors") {
      container.innerHTML = standingsList
        .map(
          (item) => `
          <div class="standing-card">
            <div class="standing-pos">${item.pos || "-"}</div>
            <div class="team-stripe" style="background-color: ${
              TEAM_COLORS[item.team_code] || "var(--f1-border)"
            };"></div>
            <div class="driver-info">
              <div class="driver-name">${item.team || "Constructor"}</div>
              <div class="driver-team">Constructor Points</div>
            </div>
            <div class="driver-pts">${item.points || 0} PTS</div>
          </div>
        `
        )
        .join("");
    } else {
      container.innerHTML = standingsList
        .map(
          (item) => `
          <div class="standing-card">
            <div class="standing-pos">${item.pos || item.position || "-"}</div>
            <div class="team-stripe" style="background-color: ${
              TEAM_COLORS[item.team_code || item.constructorId] ||
              "var(--f1-border)"
            };"></div>
            <div class="driver-info">
              <div class="driver-name">${
                item.driver || item.driverName || "Unknown"
              }</div>
              <div class="driver-team">${
                item.team || item.constructorName || ""
              }</div>
            </div>
            <div class="driver-pts">${item.points || 0} PTS</div>
          </div>
        `
        )
        .join("");
    }
  } catch (err) {
    console.error("Standings load error:", err);
    container.innerHTML = `<div style="padding: 12px; color: var(--f1-red); font-size: 0.8rem; text-align: center;">Error loading standings</div>`;
  }
}

// Load drivers for analysis page sidebar
async function loadAnalysisDriversSidebar() {
  const sidebarContainer = document.getElementById("analysisDriverList");
  if (!sidebarContainer) return;

  try {
    const res = await fetch(`/api/standings?season=2026&type=drivers`);
    const data = await res.json();
    const driversList = Array.isArray(data)
      ? data
      : data.standings || data.data || [];

    if (!driversList.length) {
      sidebarContainer.innerHTML = `<div style="padding: 12px; color: var(--f1-text-muted); font-size: 0.8rem; text-align: center;">No drivers available</div>`;
      return;
    }

    sidebarContainer.innerHTML = driversList
      .map((driver) => {
        const driverName = driver.driver || driver.driverName || "Unknown";
        const driverTeam = driver.team || driver.constructorName || "";
        const driverPos = driver.pos || driver.position || "-";
        const driverPts = driver.points || 0;
        const teamCode = driver.team_code || driver.constructorId;

        return `
        <div class="analysis-driver-item" onclick="selectDriverForHistory('${driverName.replace(
          /'/g,
          "\\'"
        )}', '${driverTeam.replace(/'/g, "\\'")}')">
          <div class="standing-pos">${driverPos}</div>
          <div class="team-stripe" style="background-color: ${
            TEAM_COLORS[teamCode] || "var(--f1-border)"
          };"></div>
          <div class="driver-info">
            <div class="driver-name">${driverName}</div>
            <div class="driver-team">${driverTeam}</div>
          </div>
          <div class="driver-pts">${driverPts} PTS</div>
        </div>
      `;
      })
      .join("");

    // Automatically select the first driver on load
    if (driversList.length > 0) {
      const first = driversList[0];
      selectDriverForHistory(
        first.driver || first.driverName,
        first.team || first.constructorName
      );
    }
  } catch (err) {
    console.error("Failed to load analysis drivers:", err);
    sidebarContainer.innerHTML = `<div style="padding: 12px; color: var(--f1-red); font-size: 0.8rem; text-align: center;">Error loading drivers</div>`;
  }
}

// Fetch and display individual driver's race history across rounds efficiently
async function selectDriverForHistory(driverName, driverTeam) {
  const contentContainer = document.getElementById("driverHistoryContent");
  if (!contentContainer) return;

  // Highlight active sidebar card
  document.querySelectorAll(".analysis-driver-item").forEach((el) => {
    el.classList.remove("active");
    if (el.querySelector(".driver-name").textContent === driverName) {
      el.classList.add("active");
    }
  });

  contentContainer.innerHTML = `
    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; gap: 10px; color: var(--f1-cyan);">
      <div style="font-family: 'JetBrains Mono', monospace; font-size: 0.85rem;">⚡ LOADING RACE LOG FOR ${driverName.toUpperCase()}...</div>
    </div>
  `;

  try {
    const res = await fetch(`/api/races?year=2026`);
    const data = await res.json();
    const racesList = Array.isArray(data)
      ? data
      : data.races || data.data || [];

    if (!racesList.length) {
      contentContainer.innerHTML = `<div style="padding: 20px; text-align: center; color: var(--f1-text-muted);">No calendar data found.</div>`;
      return;
    }

    const now = new Date();
    let historyRowsHtml = "";
    const shortDriverName = driverName.split(" ").pop();

    for (const race of racesList) {
      const eventName = race.event_name || race.raceName || "Grand Prix";
      const round = race.round || "-";
      const dateStr = race.date || "";
      const location = race.location || race.country || "";

      let grid = "-";
      let finish = "-";
      let pts = "-";

      const raceDate = new Date(dateStr);
      const isPastRace = raceDate < now;

      if (isPastRace) {
        try {
          const resultsRes = await fetch(
            `/api/results?year=2026&event_name=${encodeURIComponent(eventName)}`
          );
          if (resultsRes.ok) {
            const resultsData = await resultsRes.json();
            const classification = Array.isArray(resultsData)
              ? resultsData
              : resultsData.classification ||
                resultsData.results ||
                resultsData.data ||
                [];

            const driverResult = classification.find(
              (r) =>
                (r.driver_name &&
                  r.driver_name
                    .toLowerCase()
                    .includes(shortDriverName.toLowerCase())) ||
                (r.abbreviation &&
                  r.abbreviation.toLowerCase() ===
                    shortDriverName.toLowerCase()) ||
                (r.driver &&
                  r.driver
                    .toLowerCase()
                    .includes(shortDriverName.toLowerCase()))
            );

            if (driverResult) {
              grid = driverResult.grid !== undefined ? driverResult.grid : "-";
              finish =
                driverResult.position !== undefined
                  ? driverResult.position
                  : "-";
              pts =
                driverResult.points !== undefined
                  ? `${driverResult.points} PTS`
                  : "-";
            }
          }
        } catch (err) {
          // Silently catch individual race result errors
        }
      } else {
        grid = "Upcoming";
        finish = "-";
        pts = "-";
      }

      historyRowsHtml += `
        <tr>
          <td style="font-family: 'JetBrains Mono', monospace; font-weight: 700; color: var(--f1-red);">R${round}</td>
          <td>
            <div style="font-weight: 700;">${eventName}</div>
            <div style="font-size: 0.72rem; color: var(--f1-text-muted);">${location} • ${dateStr}</div>
          </td>
          <td style="font-family: 'JetBrains Mono', monospace;" class="res-grid">${grid}</td>
          <td style="font-family: 'JetBrains Mono', monospace; color: var(--f1-cyan);" class="res-finish">${finish}</td>
          <td style="font-family: 'JetBrains Mono', monospace; font-weight: 700;" class="res-pts">${pts}</td>
        </tr>
      `;
    }

    contentContainer.innerHTML = `
      <div class="driver-history-header">
        <div>
          <h3 style="font-size: 1.1rem; text-transform: uppercase; font-style: italic;">${driverName}</h3>
          <span style="font-size: 0.78rem; color: var(--f1-text-muted); text-transform: uppercase;">${driverTeam} • 2026 Season Performance Log</span>
        </div>
        <button class="btn-small" onclick="requestDriverAnalysis('${driverName.replace(
          /'/g,
          "\\'"
        )}')">💬 Ask AI about ${shortDriverName}</button>
      </div>
      <div class="driver-history-table-wrapper">
        <table class="history-table">
          <thead>
            <tr>
              <th>Round</th>
              <th>Grand Prix</th>
              <th>Grid</th>
              <th>Finish</th>
              <th>Points</th>
            </tr>
          </thead>
          <tbody>
            ${historyRowsHtml}
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    console.error("Error loading driver race history:", err);
    contentContainer.innerHTML = `<div style="padding: 20px; text-align: center; color: var(--f1-red);">Failed to load race history log.</div>`;
  }
}

function requestDriverAnalysis(driverName) {
  const input = document.getElementById("analysisUserInput");
  if (input) {
    input.value = `Give me a detailed performance breakdown and pace evaluation for ${driverName} in the 2026 season so far.`;
    sendAnalysisMessage();
  }
}

async function loadCalendar() {
  const container = document.getElementById("calendarContainer"); // Only present on index.html

  try {
    const res = await fetch("/api/races?year=2026");
    const data = await res.json();
    const racesList = Array.isArray(data)
      ? data
      : data.races || data.data || [];

    if (!racesList.length) {
      if (container) {
        container.innerHTML = `<div style="padding: 12px; color: var(--f1-text-muted); font-size: 0.8rem; text-align: center;">No calendar data returned</div>`;
      }
      return;
    }

    const now = new Date();
    let nextRace =
      racesList.find((r) => new Date(r.date) >= now) || racesList[0];
    if (nextRace) {
      const tickerElem = document.getElementById("tickerGrandPrix");
      if (tickerElem)
        tickerElem.innerText = `${
          nextRace.event_name || nextRace.raceName || "Grand Prix"
        } (${nextRace.date})`;
      nextRaceTargetDate = new Date(nextRace.date);
      startCountdownTicker();
    }

    if (container) {
      container.innerHTML = racesList
        .map((race) => {
          const eventName = race.event_name || race.raceName || "Grand Prix";
          return `
            <div class="race-card" onclick='onRaceSelected(${JSON.stringify(
              race
            )})'>
              <div class="race-top">
                <span class="race-round">ROUND ${race.round || "-"}</span>
                <span class="race-date">${race.date || ""}</span>
              </div>
              <div class="race-main-info">
                <div class="race-info-group">
                  <div class="race-title">${eventName}</div>
                  <div class="race-location">📍 ${race.location || ""}, ${
            race.country || ""
          }</div>
                </div>
                <button class="results-trigger-btn" title="Ask for race results" onclick="event.stopPropagation(); requestRaceResults('${eventName.replace(
                  /'/g,
                  "\\'"
                )}')">📊</button>
              </div>
            </div>
          `;
        })
        .join("");
    }
  } catch (err) {
    console.error("Calendar load error:", err);
    if (container) {
      container.innerHTML = `<div style="padding: 12px; color: var(--f1-red); font-size: 0.8rem; text-align: center;">Error loading calendar</div>`;
    }
  }
}

function startCountdownTicker() {
  if (countdownTimerInterval) clearInterval(countdownTimerInterval);

  function updateTimer() {
    if (!nextRaceTargetDate) return;
    const diff = nextRaceTargetDate - new Date();
    const countdownElem = document.getElementById("tickerCountdown");
    if (!countdownElem) return;

    if (diff <= 0) {
      countdownElem.innerText = "SESSION LIVE / COMPLETED";
      return;
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / 1000 / 60) % 60);
    const seconds = Math.floor((diff / 1000) % 60);

    countdownElem.innerText = `${days}D ${String(hours).padStart(
      2,
      "0"
    )}H ${String(minutes).padStart(2, "0")}M ${String(seconds).padStart(
      2,
      "0"
    )}S`;
  }

  updateTimer();
  countdownTimerInterval = setInterval(updateTimer, 1000);
}

async function onRaceSelected(race) {
  const eventName = race.event_name || race.raceName || "Grand Prix";
  currentSelectedEventName = eventName;

  const trackNameElem = document.getElementById("selectedTrackName");
  if (trackNameElem) trackNameElem.innerText = eventName;

  const trackRoundElem = document.getElementById("selectedTrackRound");
  if (trackRoundElem) trackRoundElem.innerText = `ROUND ${race.round || "-"}`;

  const detailLoc = document.getElementById("detailLocation");
  if (detailLoc) detailLoc.innerText = race.location || "-";

  const detailCtry = document.getElementById("detailCountry");
  if (detailCtry) detailCtry.innerText = race.country || "-";

  const detailDate = document.getElementById("detailDate");
  if (detailDate) detailDate.innerText = race.date || "-";

  const headerResultsBtn = document.getElementById("headerResultsBtn");
  if (headerResultsBtn) headerResultsBtn.style.display = "flex";

  const trackSvgContainer = document.getElementById("trackSvgContainer");
  if (!trackSvgContainer) return;

  const encodedEvent = encodeURIComponent(eventName);

  trackSvgContainer.innerHTML = `
      <div style="color: var(--f1-cyan); font-size: 0.8rem; font-family: 'JetBrains Mono', monospace; text-align: center;">
        ⚡ LOADING FASTF1 TELEMETRY MAP...
      </div>
    `;

  try {
    const response = await fetch(
      `/api/track_map?year=2026&event_name=${encodedEvent}`
    );
    if (!response.ok) throw new Error("Failed to load track asset");

    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("image/svg+xml")) {
      const svgText = await response.text();
      trackSvgContainer.innerHTML = svgText;
    } else {
      const blob = await response.blob();
      const imageUrl = URL.createObjectURL(blob);
      trackSvgContainer.innerHTML = `<img src="${imageUrl}" alt="${eventName} Circuit Map" />`;
    }
  } catch (err) {
    trackSvgContainer.innerHTML = `
        <div style="color: var(--f1-text-muted); font-size: 0.8rem; text-align: center;">
          Track telemetry unavailable
        </div>
      `;
  }
}

function requestRaceResults(eventName) {
  const query = `Give me the full race classification results and fastest lap for the 2026 ${eventName}`;
  sessionStorage.setItem("pendingQuery", query);
  window.location.href = "index.html";
}

function triggerActiveRaceResults() {
  if (currentSelectedEventName) {
    requestRaceResults(currentSelectedEventName);
  }
}

async function sendMessage() {
  const inputElem = document.getElementById("userInput");
  const sendBtn = document.getElementById("sendBtn");
  const shiftLights = document.getElementById("shiftLights");
  if (!inputElem) return;

  const query = inputElem.value.trim();
  if (!query) return;

  appendUserMessage("chatBox", query);
  inputElem.value = "";
  inputElem.disabled = true;
  if (sendBtn) sendBtn.disabled = true;
  if (shiftLights) shiftLights.classList.add("active");

  const loadingId = appendBotMessage(
    "chatBox",
    "Fetching FastF1 telemetry & analyzing grid classification...",
    "TELEMETRY LINK ACTIVE"
  );

  try {
    const res = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: query }),
    });

    const data = await res.json();
    const msgElem = document.getElementById(loadingId);
    if (msgElem) {
      msgElem.querySelector(".bot-content").innerHTML = parseMarkdown(
        data.response || data.answer || "No response generated."
      );
      msgElem.querySelector(".telemetry-status span").innerText =
        "TELEMETRY VERIFIED";
    }
  } catch (err) {
    const msgElem = document.getElementById(loadingId);
    if (msgElem) {
      msgElem.querySelector(".bot-content").innerText =
        "❌ Telemetry query failed.";
    }
  } finally {
    inputElem.disabled = false;
    if (sendBtn) sendBtn.disabled = false;
    if (shiftLights) shiftLights.classList.remove("active");
    inputElem.focus();
  }
}

async function sendAnalysisMessage() {
  const inputElem = document.getElementById("analysisUserInput");
  if (!inputElem) return;

  const query = inputElem.value.trim();
  if (!query) return;

  appendUserMessage("analysisChatBox", query);
  inputElem.value = "";
  inputElem.disabled = true;

  const loadingId = appendBotMessage(
    "analysisChatBox",
    "Running advanced telemetry comparison & pace evaluation...",
    "ANALYSIS ENGINE"
  );

  try {
    const res = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: query }),
    });

    const data = await res.json();
    const msgElem = document.getElementById(loadingId);
    if (msgElem) {
      msgElem.querySelector(".bot-content").innerHTML = parseMarkdown(
        data.response || data.answer || "No response generated."
      );
      msgElem.querySelector(".telemetry-status span").innerText =
        "ANALYSIS COMPLETE";
    }
  } catch (err) {
    const msgElem = document.getElementById(loadingId);
    if (msgElem) {
      msgElem.querySelector(".bot-content").innerText =
        "❌ Analysis query failed.";
    }
  } finally {
    inputElem.disabled = false;
    inputElem.focus();
  }
}

function appendUserMessage(boxId, text) {
  const chatBox = document.getElementById(boxId);
  if (!chatBox) return;
  const msgDiv = document.createElement("div");
  msgDiv.className = "message user-message";
  msgDiv.innerText = text;
  chatBox.appendChild(msgDiv);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function appendBotMessage(boxId, text, statusText = "TELEMETRY RESPONSE") {
  const chatBox = document.getElementById(boxId);
  if (!chatBox) return null;
  const msgDiv = document.createElement("div");
  const id = "msg-" + Date.now();
  msgDiv.id = id;
  msgDiv.className = "message bot-message";
  msgDiv.innerHTML = `
        <div class="telemetry-status"><span>${statusText}</span></div>
        <div class="bot-content">${parseMarkdown(text)}</div>
    `;
  chatBox.appendChild(msgDiv);
  chatBox.scrollTop = chatBox.scrollHeight;
  return id;
}

function clearChat() {
  const chatBox = document.getElementById("chatBox");
  if (!chatBox) return;
  chatBox.innerHTML = `
      <div class="message bot-message">
        <div class="telemetry-status"><span>SYSTEM RESET</span></div>
        <div class="bot-content">Pit Wall Telemetry log cleared.</div>
      </div>`;
}

function parseMarkdown(text) {
  if (!text) return "";
  let html = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>");
  const lines = html.split("\n");
  let inTable = false,
    tableHtml = "<table>",
    parsedLines = [];

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();
    if (line.startsWith("|") && line.endsWith("|")) {
      if (!inTable) {
        inTable = true;
        tableHtml = "<table>";
      }
      if (line.includes("---")) continue;
      const cells = line
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim());
      const tag =
        !tableHtml.includes("</td>") && !tableHtml.includes("</h1>")
          ? "th"
          : "td";
      tableHtml +=
        "<tr>" + cells.map((c) => `<${tag}>${c}</${tag}>`).join("") + "</tr>";
    } else {
      if (inTable) {
        tableHtml += "</table>";
        parsedLines.push(tableHtml);
        inTable = false;
      }
      parsedLines.push(line);
    }
  }
  if (inTable) {
    tableHtml += "</table>";
    parsedLines.push(tableHtml);
  }
  return parsedLines
    .join("<br>")
    .replace(/<br><table>/g, "<table>")
    .replace(/<\/table><br>/g, "</table>");
}

window.addEventListener("DOMContentLoaded", () => {
  loadStandings();
  loadCalendar(); // Always executes to populate nextRaceTargetDate and initialize the countdown ticker across pages
  loadAnalysisDriversSidebar();

  const pendingQuery = sessionStorage.getItem("pendingQuery");
  if (pendingQuery) {
    sessionStorage.removeItem("pendingQuery");
    const inputElem = document.getElementById("userInput");
    if (inputElem) {
      inputElem.value = pendingQuery;
      sendMessage();
    }
  }
});
