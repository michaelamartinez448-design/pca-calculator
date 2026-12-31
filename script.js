function calculateExpression(value) {
  if (!value || !value.trim()) return null;

  try {
    const cleaned = value.replace(/\s+/g, "");
    if (!/^[0-9+\-*/().]+$/.test(cleaned)) return null;

    const result = Function(`"use strict"; return (${cleaned})`)();
    return Number.isFinite(result) ? result : null;
  } catch {
    return null;
  }
}

function formatNumber(value) {
  if (value === null || !Number.isFinite(value)) return "—";
  return Number(value.toFixed(4)).toString();
}

function getIntervalData() {
  return [...document.querySelectorAll("#intervalHeaders th.interval-header")].map((header) => {
    const id = header.dataset.intervalId;
    const getValue = (field) =>
      document.querySelector(`[data-interval-id="${id}"][data-field="${field}"]`)?.value ?? "";

    return {
      drugInput: getValue("drug"),
      demandsInput: getValue("demands"),
      deliveredInput: getValue("delivered"),
      drug: calculateExpression(getValue("drug")),
      demands: calculateExpression(getValue("demands")),
      delivered: calculateExpression(getValue("delivered"))
    };
  });
}

function getBasalData() {
  return [...document.querySelectorAll(".basal-segment")].map((segment) => {
    const rateInput = segment.querySelector(".basal-rate").value;
    const hoursInput = segment.querySelector(".basal-hours").value;
    const rate = calculateExpression(rateInput);
    const hours = calculateExpression(hoursInput);

    return {
      rateInput,
      hoursInput,
      rate,
      hours,
      dose:
        rate !== null && hours !== null && rate >= 0 && hours >= 0
          ? rate * hours
          : null
    };
  });
}

function sumEnteredValues(values) {
  const entered = values.filter((value) => value !== null);
  return entered.length ? entered.reduce((sum, value) => sum + value, 0) : null;
}

function updateCalculator() {
  const intervals = getIntervalData();

  const demands = sumEnteredValues(intervals.map((item) => item.demands));
  const delivered = sumEnteredValues(intervals.map((item) => item.delivered));
  const totalDose = sumEnteredValues(intervals.map((item) => item.drug));

  const deliveryFraction =
    demands !== null && delivered !== null && demands > 0
      ? delivered / demands
      : null;

  document.getElementById("totalDemands").textContent = formatNumber(demands);
  document.getElementById("totalDelivered").textContent = formatNumber(delivered);

  document.getElementById("deliveryPercent").textContent =
    deliveryFraction === null ? "—" : `${Math.round(deliveryFraction * 100)}%`;

  const basalSegments = getBasalData();
  let totalBasal = 0;
  let hasIncompleteBasal = false;

  document.querySelectorAll(".basal-segment").forEach((segment, index) => {
    const data = basalSegments[index];

    segment.querySelector(".basal-rate-result").textContent =
      data.rate === null ? "" : `= ${formatNumber(data.rate)}`;

    segment.querySelector(".basal-hours-result").textContent =
      data.hours === null ? "" : `= ${formatNumber(data.hours)}`;

    if (data.dose !== null) {
      totalBasal += data.dose;
    } else if (data.rateInput.trim() !== "" || data.hoursInput.trim() !== "") {
      hasIncompleteBasal = true;
    }
  });

  const basalDose = totalDose === null || hasIncompleteBasal ? null : totalBasal;
  document.getElementById("basalDose").textContent = formatNumber(basalDose);
  document.getElementById("totalDose").textContent = formatNumber(totalDose);

  const bolusDose =
    totalDose !== null && basalDose !== null
      ? totalDose - basalDose
      : null;

  document.getElementById("bolusDose").textContent = formatNumber(bolusDose);

  const basalPercent =
    totalDose !== null && basalDose !== null && totalDose > 0
      ? (basalDose / totalDose) * 100
      : null;

  const bolusPercent =
    totalDose !== null && bolusDose !== null && totalDose > 0
      ? (bolusDose / totalDose) * 100
      : null;

  document.getElementById("basalPercent").textContent =
    basalPercent === null ? "—" : `${Math.round(basalPercent)}%`;

  document.getElementById("bolusPercent").textContent =
    bolusPercent === null ? "—" : `${Math.round(bolusPercent)}%`;
}

let nextIntervalId = 1;

function addInterval() {
  const id = nextIntervalId++;
  const number = document.querySelectorAll("#intervalHeaders th.interval-header").length + 1;

  const header = document.createElement("th");
  header.className = "interval-header";
  header.dataset.intervalId = id;
  header.innerHTML = `
    <div class="interval-heading">
      <strong>Interval ${number}</strong>
      ${number > 1 ? `<button type="button" class="remove-interval" aria-label="Remove interval ${number}">×</button>` : ""}
    </div>
  `;
  document.getElementById("intervalHeaders").appendChild(header);

  const fields = [
    ["drug", "text", "e.g. 8"],
    ["demands", "text", "e.g. 6"],
    ["delivered", "text", "e.g. 4"],
  ];

  fields.forEach(([field, type, placeholder]) => {
    const row = document.querySelector(`#intervalTable tbody tr[data-field="${field}"]`);
    const cell = document.createElement("td");
    const input = document.createElement("input");

    input.type = type;
    input.dataset.intervalId = id;
    input.dataset.field = field;

    if (placeholder) {
      input.placeholder = placeholder;
      input.inputMode = "decimal";
    }

    input.setAttribute("aria-label", `Interval ${number}: ${field}`);
    cell.appendChild(input);
    row.appendChild(cell);
  });

  header.querySelector(".remove-interval")?.addEventListener("click", () => {
    header.remove();

    document.querySelectorAll(`#intervalTable tbody tr`).forEach((row) => {
      row.querySelector(`[data-interval-id="${id}"]`)?.closest("td")?.remove();
    });

    renumberIntervals();
    updateCalculator();
  });

  renumberIntervals();
  updateCalculator();
}

function renumberIntervals() {
  document.querySelectorAll("#intervalHeaders th.interval-header").forEach((header, index) => {
    const number = index + 1;
    header.querySelector("strong").textContent = `Interval ${number}`;
    header.querySelector(".remove-interval")?.setAttribute(
      "aria-label",
      `Remove interval ${number}`
    );
  });
}

function addBasalSegment() {
  const container = document.getElementById("basalSegments");
  const number = container.querySelectorAll(".basal-segment").length + 1;

  const segment = document.createElement("div");
  segment.className = "basal-segment";
  segment.innerHTML = `
    <div class="segment-header">
      <strong>Segment ${number}</strong>
      <button type="button" class="remove-interval remove-segment" aria-label="Remove segment ${number}">×</button>
    </div>
    <div class="input-row">
      <div class="input-group">
        <label>Basal rate</label>
        <div class="unit-input">
          <input class="basal-rate" type="text" inputmode="decimal" placeholder="e.g. 0.5">
          <span>mg/hr</span>
        </div>
        <div class="calculated basal-rate-result"></div>
      </div>
      <div class="input-group">
        <label>Duration</label>
        <div class="unit-input">
          <input class="basal-hours" type="text" inputmode="decimal" placeholder="e.g. 6">
          <span>hr</span>
        </div>
        <div class="calculated basal-hours-result"></div>
      </div>
    </div>
    
  `;

  container.appendChild(segment);
  segment.querySelectorAll("input").forEach((input) => {
    input.addEventListener("input", updateCalculator);
  });

  segment.querySelector(".remove-segment").addEventListener("click", () => {
    segment.remove();
    renumberBasalSegments();
    updateCalculator();
  });

  updateCalculator();
}

function renumberBasalSegments() {
  document.querySelectorAll(".basal-segment").forEach((segment, index) => {
    segment.querySelector(".segment-header strong").textContent =
      `Segment ${index + 1}`;
  });
}

function buildCopyText() {
  const intervals = getIntervalData();

  const demands = sumEnteredValues(intervals.map((item) => item.demands));
  const delivered = sumEnteredValues(intervals.map((item) => item.delivered));
  const totalDose = sumEnteredValues(intervals.map((item) => item.drug));

  const deliveryFraction =
    demands !== null && delivered !== null && demands > 0
      ? delivered / demands
      : null;

  const basalSegments = getBasalData();
  const hasIncompleteBasal = basalSegments.some(
    (item) =>
      (item.rateInput.trim() !== "" || item.hoursInput.trim() !== "") &&
      item.dose === null
  );
  const totalBasal = totalDose === null || hasIncompleteBasal
    ? null
    : basalSegments.reduce((sum, item) => sum + (item.dose ?? 0), 0);

  const bolusDose =
    totalDose !== null && totalBasal !== null
      ? totalDose - totalBasal
      : null;

  const basalPercent =
    totalDose !== null && totalBasal !== null && totalDose > 0
      ? (totalBasal / totalDose) * 100
      : null;

  const bolusPercent =
    totalDose !== null && bolusDose !== null && totalDose > 0
      ? (bolusDose / totalDose) * 100
      : null;

  return [
    `Total demands: ${formatNumber(demands)}`,
    `Doses delivered: ${formatNumber(delivered)}`,
    `Delivery rate: ${deliveryFraction === null ? "—" : Math.round(deliveryFraction * 100) + "%"}`,
    "",
    `Total PCA dose: ${formatNumber(totalDose)} mg`,
    `Total basal dose: ${formatNumber(totalBasal)} mg (${basalPercent === null ? "—" : Math.round(basalPercent) + "%"} of total PCA dose)`,
    `Total bolus dose: ${formatNumber(bolusDose)} mg (${bolusPercent === null ? "—" : Math.round(bolusPercent) + "%"} of total PCA dose)`
  ].join("\n");
}

document.getElementById("addIntervalButton").addEventListener("click", addInterval);
document.getElementById("addBasalButton").addEventListener("click", addBasalSegment);
document.getElementById("basalSegments").addEventListener("input", updateCalculator);

document.getElementById("intervalTable").addEventListener("input", updateCalculator);




document.getElementById("clearButton").addEventListener("click", () => {
  document.querySelectorAll("#intervalHeaders th.interval-header").forEach((header) => {
    const id = header.dataset.intervalId;
    header.remove();

    document.querySelectorAll("#intervalTable tbody tr").forEach((row) => {
      row.querySelector(`[data-interval-id="${id}"]`)?.closest("td")?.remove();
    });
  });

  nextIntervalId = 1;
  for (let i = 0; i < 3; i++) addInterval();

  const basalContainer = document.getElementById("basalSegments");
  basalContainer.innerHTML = `
    <div class="basal-segment">
      <div class="segment-header">
        <strong>Segment 1</strong>
        <button type="button" class="remove-interval remove-segment" aria-label="Remove segment 1">×</button>
      </div>
      <div class="input-row">
        <div class="input-group">
          <label>Basal rate</label>
          <div class="unit-input">
            <input class="basal-rate" type="text" inputmode="decimal" placeholder="e.g. 0.5">
            <span>mg/hr</span>
          </div>
          <div class="calculated basal-rate-result"></div>
        </div>
        <div class="input-group">
          <label>Duration</label>
          <div class="unit-input">
            <input class="basal-hours" type="text" inputmode="decimal" placeholder="e.g. 6">
            <span>hr</span>
          </div>
          <div class="calculated basal-hours-result"></div>
        </div>
      </div>
      
    </div>
  `;

  updateCalculator();
});

document.getElementById("copyButton").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(buildCopyText());
    const button = document.getElementById("copyButton");
    button.textContent = "Copied!";
    setTimeout(() => {
      button.textContent = "Copy Results";
    }, 1500);
  } catch {
    alert("Unable to copy results. Please copy them manually.");
  }
});

for (let i = 0; i < 3; i++) {
  addInterval();
}
updateCalculator();
