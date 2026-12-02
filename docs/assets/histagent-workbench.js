import {
  callHistAgentService,
  waitForHistAgentService,
  generateHistAgentReadout
} from "./histagent-services.js?v=20261126availability";
const LOCAL_DIAMETER_UM = 55;
const CONTEXT_DIAMETER_UM = 220;
const EXAMPLE_MANIFEST_URL = "/assets/gsm5924036-spots.json";
const ATLAS_IMAGE_QUERY_KEY = "histagent-atlas-image-query";

const tissueImage = document.querySelector("#histagent-tissue-image");
const tissueStage = document.querySelector("#histagent-tissue-stage");
const tissueLayer = document.querySelector("#histagent-tissue-layer");
const spotGrid = document.querySelector("#histagent-spot-grid");
const spotCanvasContext = spotGrid.getContext("2d");
const contextRing = document.querySelector("#histagent-context-ring");
const zoomInButton = document.querySelector("#histagent-zoom-in");
const zoomOutButton = document.querySelector("#histagent-zoom-out");
const zoomResetButton = document.querySelector("#histagent-zoom-reset");
const fileInput = document.querySelector("#histagent-file");
const uploadZone = document.querySelector("#histagent-upload-zone");
const exampleButton = document.querySelector("#histagent-example");
const mppInput = document.querySelector("#histagent-mpp");
const speciesInput = document.querySelector("#histagent-species");
const organInput = document.querySelector("#histagent-organ");
const generateButton = document.querySelector("#histagent-generate");
const stageLoading = document.querySelector("#histagent-stage-loading");
const spotCount = document.querySelector("#histagent-spot-count");
const spotId = document.querySelector("#selected-spot-id");
const selectedCoordinates = document.querySelector("#histagent-selected-coordinates");
const localPreview = document.querySelector("#histagent-local-preview");
const contextPreview = document.querySelector("#histagent-context-preview");
const runStatus = document.querySelector("#histagent-run-status");
const evidenceBadge = document.querySelector("#histagent-evidence-badge");
const evidencePanel = document.querySelector("#histagent-evidence-panel");
const geneCount = document.querySelector("#histagent-gene-count");
const geneList = document.querySelector("#histagent-gene-list");
const evidenceFields = document.querySelector("#histagent-evidence-fields");
const chatForm = document.querySelector("#histagent-chat-form");
const chatInput = document.querySelector("#histagent-chat-input");
const chatButton = chatForm?.querySelector("button");
const chatLog = document.querySelector("#histagent-chat-log");

const markerCatalog = {
  cells: [
    { label: "B cell", markers: ["MS4A1", "CD79A", "CD74", "CD37", "CD79B", "CD22", "IGKC", "CD19"] },
    { label: "Plasma cell", markers: ["JCHAIN", "MZB1", "XBP1", "IGHG1", "IGHA1", "SDC1"] },
    { label: "T cell", markers: ["CD3D", "CD3E", "CD3G", "TRBC1", "TRBC2", "IL7R"] },
    { label: "Myeloid cell", markers: ["C1QA", "C1QB", "C1QC", "LYZ", "CTSS", "FCER1G", "TYROBP"] },
    { label: "Stromal cell", markers: ["COL1A1", "COL1A2", "COL3A1", "DCN", "LUM", "COL6A1", "COL6A2"] },
    { label: "Endothelial cell", markers: ["PECAM1", "VWF", "EMCN", "KDR", "ENG", "RAMP2"] },
    { label: "Epithelial cell", markers: ["EPCAM", "KRT8", "KRT18", "KRT19", "KRT7", "MUC1"] },
    { label: "Neuron", markers: ["NRGN", "SNAP25", "SYT1", "UCHL1", "NEFL", "RBFOX3"] },
    { label: "Astrocyte", markers: ["GFAP", "AQP4", "SLC1A3", "ALDOC", "CST3", "CLU", "SPARCL1"] },
    { label: "Oligodendrocyte", markers: ["MBP", "PLP1", "MOG", "MAG", "CNP", "CLDN11"] },
    { label: "Cardiomyocyte", markers: ["MYH6", "MYH7", "TNNT2", "ACTC1", "MYL2", "TNNI3"] }
  ],
  programs: [
    { label: "Antigen presentation", markers: ["CD74", "HLA-DRA", "HLA-DRB1", "HLA-DPA1", "HLA-DPB1", "B2M"] },
    { label: "Lymphoid organization", markers: ["CXCL13", "CCL19", "CCL21", "LTB", "LTA", "IL7R"] },
    { label: "Immunoglobulin production", markers: ["IGKC", "IGHG1", "IGHG2", "IGHM", "IGHA1", "JCHAIN", "MZB1"] },
    { label: "Extracellular matrix organization", markers: ["COL1A1", "COL1A2", "COL3A1", "DCN", "LUM", "COL6A1"] },
    { label: "Epithelial identity", markers: ["EPCAM", "KRT8", "KRT18", "KRT19", "KRT7"] },
    { label: "Cell proliferation", markers: ["MKI67", "TOP2A", "STMN1", "TUBA1B", "HMGB2", "CENPF"] },
    { label: "Neuronal activity", markers: ["NRGN", "SNAP25", "SYT1", "UCHL1", "NEFL", "GPM6A"] },
    { label: "Myelination", markers: ["MBP", "PLP1", "MOG", "MAG", "CNP", "CLDN11"] },
    { label: "Muscle contraction", markers: ["MYH6", "MYH7", "TNNT2", "ACTC1", "MYL2", "TNNI3"] },
    { label: "Oxidative phosphorylation", markers: ["NDUFA4", "COX6C", "COX6A1", "COX4I1", "COX5B", "ATP5F1E"] }
  ]
};

let sourceFile = null;
let sourceUrl = "/assets/gsm5924036.jpg";
let sourceLabel = "Human clear-cell renal cell carcinoma · GSM5924036";
let spots = [];
let selectedSpot = null;
let currentEvidence = null;
let chatHistory = [];
let evidenceSpotKey = "";
let isDefaultExample = true;
let sourceRevision = 0;
let exampleManifest = null;
let viewerZoom = 1;
let viewerPanX = 0;
let viewerPanY = 0;
let dragState = null;
let suppressNextSpotClick = false;
let selectionRevision = 0;
let inferencePending = false;
let pendingButtonLabel = "";
let inferenceAttempt = 0;
let activeChatRequest = null;

const MIN_VIEWER_ZOOM = 1;
const MAX_VIEWER_ZOOM = 8;

function clampViewerPan() {
  if (viewerZoom <= MIN_VIEWER_ZOOM) {
    viewerPanX = 0;
    viewerPanY = 0;
    return;
  }
  const maximumX = tissueStage.clientWidth * (viewerZoom - 1) / 2;
  const maximumY = tissueStage.clientHeight * (viewerZoom - 1) / 2;
  viewerPanX = Math.max(-maximumX, Math.min(maximumX, viewerPanX));
  viewerPanY = Math.max(-maximumY, Math.min(maximumY, viewerPanY));
}

function applyViewerTransform() {
  clampViewerPan();
  tissueLayer.style.transform = `translate3d(${viewerPanX}px, ${viewerPanY}px, 0) scale(${viewerZoom})`;
  zoomInButton.disabled = viewerZoom >= MAX_VIEWER_ZOOM;
  zoomOutButton.disabled = viewerZoom <= MIN_VIEWER_ZOOM;
  zoomResetButton.disabled = viewerZoom <= MIN_VIEWER_ZOOM && viewerPanX === 0 && viewerPanY === 0;
  tissueStage.dataset.zoom = viewerZoom.toFixed(2);
}

function setViewerZoom(nextZoom, anchorX = tissueStage.clientWidth / 2, anchorY = tissueStage.clientHeight / 2) {
  const clampedZoom = Math.max(MIN_VIEWER_ZOOM, Math.min(MAX_VIEWER_ZOOM, nextZoom));
  if (Math.abs(clampedZoom - viewerZoom) < 0.001) return;
  const centerX = tissueStage.clientWidth / 2;
  const centerY = tissueStage.clientHeight / 2;
  const ratio = clampedZoom / viewerZoom;
  viewerPanX = anchorX - centerX - (anchorX - centerX - viewerPanX) * ratio;
  viewerPanY = anchorY - centerY - (anchorY - centerY - viewerPanY) * ratio;
  viewerZoom = clampedZoom;
  applyViewerTransform();
}

function resetViewer() {
  viewerZoom = MIN_VIEWER_ZOOM;
  viewerPanX = 0;
  viewerPanY = 0;
  applyViewerTransform();
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function setStatus(message, error = false) {
  runStatus.textContent = message;
  runStatus.setAttribute("data-error", String(error));
}

function waitForTissueImage({ timeoutMs = 15000 } = {}) {
  return new Promise((resolve, reject) => {
    let timer;
    const cleanup = () => {
      clearTimeout(timer);
      tissueImage.removeEventListener("load", loaded);
      tissueImage.removeEventListener("error", failed);
    };
    const failed = () => {
      cleanup();
      reject(new Error("The tissue image could not be loaded. Please reload the page or upload another image."));
    };
    const loaded = () => {
      if (!tissueImage.naturalWidth) return failed();
      cleanup();
      resolve();
    };
    // onImageReady was registered first, so its spot/status setup completes
    // before this listener releases the availability check.
    tissueImage.addEventListener("load", loaded);
    tissueImage.addEventListener("error", failed);
    timer = setTimeout(failed, timeoutMs);
    if (tissueImage.complete) loaded();
  });
}

async function checkInitialServiceAvailability() {
  const attempt = inferenceAttempt;
  setStatus("Checking service availability…");
  try {
    const shouldContinue = () => inferenceAttempt === attempt && !inferencePending && !currentEvidence;
    await waitForHistAgentService({
      shouldContinue,
      onStarting: () => {
        if (shouldContinue()) setStatus("The model service is waking up. This page will check readiness automatically. You can select a tissue spot while it loads.");
      }
    });
    if (!shouldContinue()) return;
    setStatus("Generate an evidence card for your selected spot to start a conversation.");
  } catch (error) {
    if (inferenceAttempt !== attempt || inferencePending || currentEvidence) return;
    setStatus(`${error.message} Image upload and spot selection remain available; choose Generate evidence card to retry.`, true);
  }
}


const resultsPane = document.querySelector("#histagent-results");
const suggestedQuestions = document.querySelector(".ha-chat-prompts");
const conversationTitle = document.querySelector("#histagent-conversation-title");
const imageSettings = document.querySelector("#histagent-settings");
const compactSettings = window.matchMedia?.("(max-width: 760px)");
if (compactSettings) {
  imageSettings.open = !compactSettings.matches;
  compactSettings.addEventListener("change", ({ matches }) => { imageSettings.open = !matches; });
}

const imageViewButton = document.querySelector("#ha-view-image");
const evidenceViewButton = document.querySelector("#ha-view-evidence");

function showSpotView(showEvidence) {
  evidencePanel.hidden = !showEvidence;
  tissueStage.style.visibility = showEvidence ? "hidden" : "";
  imageViewButton.setAttribute("aria-pressed", String(!showEvidence));
  evidenceViewButton.setAttribute("aria-pressed", String(showEvidence));
}

imageViewButton.addEventListener("click", () => showSpotView(false));
evidenceViewButton.addEventListener("click", () => showSpotView(true));

function updateCardActions() {
  const label = inferencePending ? pendingButtonLabel : currentEvidence ? "Regenerate evidence card" : "Generate evidence card";
  generateButton.disabled = inferencePending || !selectedSpot;
  generateButton.textContent = label;
}

function showRunPhase(title, message, buttonLabel) {
  pendingButtonLabel = buttonLabel;
  updateCardActions();
  document.querySelector("#histagent-stage-title").textContent = title;
  document.querySelector("#histagent-stage-description").textContent = message;
  setStatus(message);
}

function setBusy(value) {
  inferencePending = value;
  updateCardActions();
  stageLoading.hidden = !value;
}

function setWorkflowStep(name) {
  document.querySelectorAll(".histagent-steps li").forEach((step) => {
    const stepName = step.dataset.step;
    step.classList.remove("active", "complete");
    if (name === "image") {
      if (stepName === "image") step.classList.add("active");
    } else if (name === "spot") {
      if (stepName === "image") step.classList.add("complete");
      if (stepName === "spot") step.classList.add("active");
    } else {
      if (stepName === "image" || stepName === "spot") step.classList.add("complete");
      if (stepName === "evidence") step.classList.add("active");
    }
  });
}

function displayBox() {
  if (!tissueImage.naturalWidth || !tissueImage.naturalHeight) return null;
  const stageWidth = tissueStage.clientWidth;
  const stageHeight = tissueStage.clientHeight;
  const scale = Math.min(
    stageWidth / tissueImage.naturalWidth,
    stageHeight / tissueImage.naturalHeight
  );
  const width = tissueImage.naturalWidth * scale;
  const height = tissueImage.naturalHeight * scale;
  return {
    left: (stageWidth - width) / 2,
    top: (stageHeight - height) / 2,
    width,
    height,
    scale
  };
}

function imageTissueMask() {
  const limit = 280;
  const ratio = Math.min(limit / tissueImage.naturalWidth, limit / tissueImage.naturalHeight, 1);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(tissueImage.naturalWidth * ratio));
  canvas.height = Math.max(1, Math.round(tissueImage.naturalHeight * ratio));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  try {
    context.drawImage(tissueImage, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    return {
      isTissue(x, y) {
        const px = Math.max(0, Math.min(canvas.width - 1, Math.round(x * ratio)));
        const py = Math.max(0, Math.min(canvas.height - 1, Math.round(y * ratio)));
        const offset = (py * canvas.width + px) * 4;
        const red = pixels[offset];
        const green = pixels[offset + 1];
        const blue = pixels[offset + 2];
        const brightness = (red + green + blue) / 3;
        const spread = Math.max(red, green, blue) - Math.min(red, green, blue);
        return brightness < 232 || (brightness < 242 && spread > 30);
      }
    };
  } catch {
    return { isTissue: () => true };
  }
}

function createSpots(preserveEvidence = false) {
  if (!tissueImage.naturalWidth || !tissueImage.naturalHeight) {
    clearSpotSelection();
    return;
  }
  if (isDefaultExample && exampleManifest) {
    spots = exampleManifest.spots.map((spot) => ({
      ...spot,
      xNorm: Number(spot.x) / tissueImage.naturalWidth,
      yNorm: Number(spot.y) / tissueImage.naturalHeight
    }));
    const defaultSpot = spots.find(
      (spot) => spot.barcode === exampleManifest.default_barcode
    ) || spots[0];
    selectSpot(defaultSpot, { preserveEvidence });
    spotCount.textContent = `${spots.length.toLocaleString()} Visium spots · 55 µm`;
    return;
  }
  const mpp = Number(mppInput.value);
  if (!Number.isFinite(mpp) || mpp <= 0) {
    clearSpotSelection();
    setStatus("Enter a valid image scale before dividing the image into spots.", true);
    return;
  }
  const physicalSpacingPixels = 80 / mpp;
  const minimumSpacingForDisplay = Math.sqrt(
    (tissueImage.naturalWidth * tissueImage.naturalHeight) / 360
  );
  const spacing = Math.max(physicalSpacingPixels, minimumSpacingForDisplay);
  const margin = spacing / 2;
  const mask = imageTissueMask();
  const nextSpots = [];
  let row = 0;
  for (let y = margin; y < tissueImage.naturalHeight - margin / 2; y += spacing) {
    let column = 0;
    const offset = row % 2 ? spacing / 2 : 0;
    for (let x = margin + offset; x < tissueImage.naturalWidth - margin / 2; x += spacing) {
      if (mask.isTissue(x, y)) {
        nextSpots.push({
          id: `S${String(nextSpots.length + 1).padStart(3, "0")}`,
          x,
          y,
          xNorm: x / tissueImage.naturalWidth,
          yNorm: y / tissueImage.naturalHeight
        });
      }
      column += 1;
    }
    row += 1;
  }
  spots = nextSpots;
  const center = spots.reduce((best, spot) => {
    const distance = (spot.xNorm - 0.5) ** 2 + (spot.yNorm - 0.5) ** 2;
    return !best || distance < best.distance ? { spot, distance } : best;
  }, null)?.spot || spots[0];
  if (!center) {
    clearSpotSelection();
    setStatus("No tissue sampling spots were found. Choose an image with visible tissue or check its scale.", true);
    return;
  }
  selectSpot(center, { preserveEvidence });
  spotCount.textContent = `${spots.length.toLocaleString()} 55 µm sampling spots`;
}

function renderSpots() {
  const box = displayBox();
  if (!box) return;
  const width = tissueStage.clientWidth;
  const height = tissueStage.clientHeight;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const renderWidth = Math.max(1, Math.round(width * pixelRatio));
  const renderHeight = Math.max(1, Math.round(height * pixelRatio));
  if (spotGrid.width !== renderWidth || spotGrid.height !== renderHeight) {
    spotGrid.width = renderWidth;
    spotGrid.height = renderHeight;
  }
  spotCanvasContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  spotCanvasContext.clearRect(0, 0, width, height);

  const spotDiameter = Math.max(
    isDefaultExample ? 4 : 8,
    Math.min(12, (LOCAL_DIAMETER_UM / Number(mppInput.value)) * box.scale)
  );
  const radius = spotDiameter / 2;
  spotCanvasContext.beginPath();
  spots.forEach((spot) => {
    if (spot.id === selectedSpot?.id) return;
    const x = box.left + spot.xNorm * box.width;
    const y = box.top + spot.yNorm * box.height;
    spotCanvasContext.moveTo(x + radius, y);
    spotCanvasContext.arc(x, y, radius, 0, Math.PI * 2);
  });
  spotCanvasContext.fillStyle = "rgba(255, 255, 255, 0.20)";
  spotCanvasContext.strokeStyle = "rgba(24, 119, 101, 0.70)";
  spotCanvasContext.lineWidth = 0.75;
  spotCanvasContext.fill();
  spotCanvasContext.stroke();

  if (selectedSpot) {
    const x = box.left + selectedSpot.xNorm * box.width;
    const y = box.top + selectedSpot.yNorm * box.height;
    const selectedRadius = Math.max(4, radius * 1.8);
    spotCanvasContext.save();
    spotCanvasContext.beginPath();
    spotCanvasContext.arc(x, y, selectedRadius + 2.5, 0, Math.PI * 2);
    spotCanvasContext.fillStyle = "rgba(239, 163, 58, 0.28)";
    spotCanvasContext.fill();
    spotCanvasContext.beginPath();
    spotCanvasContext.arc(x, y, selectedRadius, 0, Math.PI * 2);
    spotCanvasContext.fillStyle = "#efa33a";
    spotCanvasContext.strokeStyle = "#ffffff";
    spotCanvasContext.lineWidth = 1.5;
    spotCanvasContext.fill();
    spotCanvasContext.stroke();
    spotCanvasContext.restore();
  }
  positionContextRing();
}

function eventPointOnSpotCanvas(event) {
  const bounds = spotGrid.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return null;
  return {
    x: (event.clientX - bounds.left) * tissueStage.clientWidth / bounds.width,
    y: (event.clientY - bounds.top) * tissueStage.clientHeight / bounds.height
  };
}

function nearestSpotAtPoint(point) {
  const box = displayBox();
  if (!box || !point) return null;
  if (
    point.x < box.left || point.x > box.left + box.width ||
    point.y < box.top || point.y > box.top + box.height
  ) return null;
  let nearest = null;
  let nearestDistance = Number.POSITIVE_INFINITY;
  spots.forEach((spot) => {
    const x = box.left + spot.xNorm * box.width;
    const y = box.top + spot.yNorm * box.height;
    const distance = (point.x - x) ** 2 + (point.y - y) ** 2;
    if (distance < nearestDistance) {
      nearest = spot;
      nearestDistance = distance;
    }
  });
  return nearest;
}

function directionalSpot(horizontal, vertical) {
  if (!selectedSpot) return spots[0] || null;
  let nearest = null;
  let nearestScore = Number.POSITIVE_INFINITY;
  spots.forEach((spot) => {
    if (spot.id === selectedSpot.id) return;
    const dx = spot.xNorm - selectedSpot.xNorm;
    const dy = spot.yNorm - selectedSpot.yNorm;
    const forward = dx * horizontal + dy * vertical;
    if (forward <= 0) return;
    const sideways = Math.abs(dx * vertical - dy * horizontal);
    const score = forward + sideways * 3;
    if (score < nearestScore) {
      nearest = spot;
      nearestScore = score;
    }
  });
  return nearest;
}

function positionContextRing() {
  const box = displayBox();
  contextRing.hidden = !box || !selectedSpot;
  if (!box || !selectedSpot) return;
  const size = Math.max(
    24,
    Math.min(130, (CONTEXT_DIAMETER_UM / Number(mppInput.value)) * box.scale)
  );
  contextRing.style.left = `${box.left + selectedSpot.xNorm * box.width}px`;
  contextRing.style.top = `${box.top + selectedSpot.yNorm * box.height}px`;
  contextRing.style.width = `${size}px`;
  contextRing.style.height = `${size}px`;
}

function canvasCrop(centerX, centerY, diameterUm, outputSize = 224) {
  const mpp = Number(mppInput.value);
  const sourceSide = diameterUm / mpp;
  const canvas = document.createElement("canvas");
  canvas.width = outputSize;
  canvas.height = outputSize;
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, outputSize, outputSize);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";

  const sourceLeft = centerX - sourceSide / 2;
  const sourceTop = centerY - sourceSide / 2;
  const sx = Math.max(0, sourceLeft);
  const sy = Math.max(0, sourceTop);
  const sourceRight = Math.min(tissueImage.naturalWidth, sourceLeft + sourceSide);
  const sourceBottom = Math.min(tissueImage.naturalHeight, sourceTop + sourceSide);
  const sw = Math.max(0, sourceRight - sx);
  const sh = Math.max(0, sourceBottom - sy);
  if (sw && sh) {
    const scale = outputSize / sourceSide;
    context.drawImage(
      tissueImage,
      sx,
      sy,
      sw,
      sh,
      (sx - sourceLeft) * scale,
      (sy - sourceTop) * scale,
      sw * scale,
      sh * scale
    );
  }
  return canvas;
}

function updateCropPreviews() {
  if (!selectedSpot) return;
  const localCanvas = canvasCrop(selectedSpot.x, selectedSpot.y, LOCAL_DIAMETER_UM);
  const contextCanvas = canvasCrop(selectedSpot.x, selectedSpot.y, CONTEXT_DIAMETER_UM);
  localPreview.src = localCanvas.toDataURL("image/png");
  contextPreview.src = contextCanvas.toDataURL("image/png");
  localPreview.hidden = false;
  contextPreview.hidden = false;
  const coordinateText = `Center ${Math.round(selectedSpot.x)}, ${Math.round(selectedSpot.y)} px`;
  selectedCoordinates.textContent = selectedSpot.array_row == null
    ? `${coordinateText} · 55 µm sampling diameter`
    : `${coordinateText} · Visium row ${selectedSpot.array_row}, column ${selectedSpot.array_col} · 55 µm`;
}

function clearSpotSelection() {
  selectedSpot = null;
  spots = [];
  clearEvidenceForSelection();
  spotId.textContent = "No spot selected";
  spotCount.textContent = "0 sampling spots";
  selectedCoordinates.textContent = "Select a tissue spot to view its coordinates.";
  localPreview.removeAttribute("src");
  contextPreview.removeAttribute("src");
  localPreview.hidden = true;
  contextPreview.hidden = true;
  contextRing.hidden = true;
  spotCanvasContext.clearRect(0, 0, spotGrid.width, spotGrid.height);
  renderSpots();
  setWorkflowStep("image");
}

function clearEvidenceForSelection() {
  selectionRevision += 1;
  activeChatRequest = null;
  currentEvidence = null;
  evidenceSpotKey = "";
  resultsPane.dataset.ready = "false";
  suggestedQuestions.open = true;
  conversationTitle.textContent = "Conversation";
  evidenceBadge.textContent = "Not generated";
  evidenceViewButton.disabled = true;
  showSpotView(false);
  geneCount.textContent = "Awaiting HistAgent";
  geneList.replaceChildren();
  evidenceFields.innerHTML = `
    <div class="histagent-evidence-empty">
      Analyze the selected spot with HistAgent.
    </div>
  `;
  chatHistory = [];
  chatLog.replaceChildren();
  updateCardActions();
  chatInput.disabled = false;
  chatInput.placeholder = "Draft a question about this spot…";
  chatButton.disabled = true;
}

function selectSpot(spot, options = {}) {
  if (!spot) return;
  const changed = selectedSpot?.id !== spot.id;
  selectedSpot = spot;
  updateCardActions();
  spotId.textContent = spot.barcode ? `Visium barcode: ${spot.barcode}` : `Spot ID: ${spot.id}`;
  renderSpots();
  updateCropPreviews();
  setWorkflowStep("spot");
  if (changed && !options.preserveEvidence) {
    clearEvidenceForSelection();
    setStatus("Generate an evidence card for the selected spot.");
  }
}

function matchedEvidence(genes, entries) {
  const geneSet = new Set(genes.map((gene) => gene.toUpperCase()));
  return entries
    .map((entry) => ({
      label: entry.label,
      genes: entry.markers.filter((gene) => geneSet.has(gene.toUpperCase()))
    }))
    .filter((entry) => entry.genes.length)
    .sort((a, b) => b.genes.length - a.genes.length)
    .slice(0, 4);
}

function captureSelection() {
  return {
    revision: selectionRevision,
    spot: selectedSpot ? { ...selectedSpot } : null,
    species: speciesInput.value,
    organ: organInput.value,
    mpp: mppInput.value,
    sourceUrl,
    sourceLabel,
    isDefaultExample
  };
}

function isCurrentSelection(selection) {
  return selection.revision === selectionRevision
    && selection.spot?.id === selectedSpot?.id
    && selection.spot?.x === selectedSpot?.x
    && selection.spot?.y === selectedSpot?.y
    && selection.species === speciesInput.value
    && selection.organ === organInput.value
    && selection.mpp === mppInput.value
    && selection.sourceUrl === sourceUrl;
}

function buildEvidence(genes, options = {}) {
  const selection = options.selection || captureSelection();
  const spot = selection.spot;
  const cleanGenes = genes
    .map((gene) => String(gene || "").trim())
    .filter(Boolean)
    .filter((gene, index, values) => values.indexOf(gene) === index)
    .slice(0, 50);
  const cells = options.cellOverride || matchedEvidence(cleanGenes, markerCatalog.cells);
  const programs = options.programOverride || matchedEvidence(cleanGenes, markerCatalog.programs);
  return {
    spot: {
      id: spot?.id || "S112",
      barcode: spot?.barcode || null,
      species: selection.species || "human",
      organ: selection.organ || "kidney",
      x: spot ? Math.round(spot.x) : 759,
      y: spot ? Math.round(spot.y) : 875,
      array_row: spot?.array_row ?? null,
      array_col: spot?.array_col ?? null
    },
    ranked_genes: cleanGenes,
    cell_type_composition: cells,
    pathway_evidence: Object.fromEntries(programs.map((item) => [item.label, item.genes])),
    spatial_context: {
      available: true,
      selected_spot: spot?.id || "S112",
      local_diameter_um: LOCAL_DIAMETER_UM,
      context_diameter_um: CONTEXT_DIAMETER_UM,
      coordinate_source: selection.isDefaultExample
        ? "Official 10x Visium tissue positions for GSM5924036"
        : "User-defined physical sampling grid",
      interpretation: options.spatialLabel || "Selected spot interpreted with surrounding tissue context"
    },
    display: {
      cells,
      programs,
      spatialLabel: options.spatialLabel || "Selected spot with surrounding tissue context"
    },
    provenance: {
      source: options.source || "HistAgent ranked molecular readout",
      image_name: selection.sourceLabel
    }
  };
}

function geneMarkup(genes) {
  return genes.length
    ? genes.map((gene) => `<em>${escapeHtml(gene)}</em>`).join(", ")
    : "No supporting genes from the displayed marker groups";
}

function renderEvidence(evidence, badge = "Generated") {
  activeChatRequest = null;
  currentEvidence = evidence;
  evidenceSpotKey = evidence.spot?.id || "generated";
  const genes = evidence.ranked_genes || [];
  const cells = evidence.display?.cells || evidence.cell_type_composition || [];
  const programs = evidence.display?.programs || Object.entries(evidence.pathway_evidence || {})
    .map(([label, support]) => ({ label, genes: Array.isArray(support) ? support : [] }));
  resultsPane.dataset.ready = "true";
  suggestedQuestions.open = false;
  conversationTitle.textContent = "Ask about this spot";
  evidenceBadge.textContent = genes.length ? `${genes.length} ranked genes` : badge;
  evidenceViewButton.disabled = false;
  showSpotView(true);
  geneCount.textContent = `Top ${Math.min(20, genes.length)} of ${genes.length}`;
  geneList.innerHTML = genes.slice(0, 20)
    .map((gene) => `<li><em>${escapeHtml(gene)}</em></li>`)
    .join("");
  const cellLabel = cells.length ? cells.map((item) => item.label).join(" · ") : "No predefined cell marker group";
  const cellGenes = cells.flatMap((item) => item.genes || []).filter((gene, index, list) => list.indexOf(gene) === index);
  const programLabel = programs.length ? programs.map((item) => item.label).join(" · ") : "No predefined program marker group";
  const programGenes = programs.flatMap((item) => item.genes || []).filter((gene, index, list) => list.indexOf(gene) === index);
  evidenceFields.innerHTML = `
    <article>
      <span>Cell evidence</span>
      <strong>${escapeHtml(cellLabel)}</strong>
      <p>${geneMarkup(cellGenes)}</p>
    </article>
    <article>
      <span>Program evidence</span>
      <strong>${escapeHtml(programLabel)}</strong>
      <p>${geneMarkup(programGenes)}</p>
    </article>
    <article>
      <span>Spatial context</span>
      <strong>${escapeHtml(evidence.display?.spatialLabel || evidence.spatial_context?.interpretation || "Selected tissue spot")}</strong>
      <p>Selected 55 µm spot interpreted with its 220 µm surrounding context.</p>
    </article>
  `;
  chatHistory = [];
  chatInput.disabled = false;
  chatInput.placeholder = "Ask about the selected spot";
  chatButton.disabled = false;
  chatLog.innerHTML = `
    <div class="atlas-message assistant">
      <span>HistAgent</span>
      <p>The evidence card for the selected spot is ready.${genes.length ? ` The highest-ranked genes are ${geneMarkup(genes.slice(0, 3))}.` : ""}</p>
    </div>
  `;
  setWorkflowStep("evidence");
}

function normalizeRows(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (Array.isArray(value.data)) return value.data;
  return [];
}

function parseGenes(rows, sentence) {
  const fromRows = normalizeRows(rows)
    .map((row) => Array.isArray(row) ? row[1] : row?.Gene || row?.gene)
    .filter(Boolean);
  if (fromRows.length) return fromRows;
  return String(sentence || "")
    .replaceAll("→", ",")
    .split(/[\s,;|\n]+/)
    .map((value) => value.trim())
    .filter((value) => /^[A-Za-z][A-Za-z0-9.-]{1,24}$/.test(value))
    .slice(0, 50);
}

function canvasBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not prepare the selected H&E view")), "image/png");
  });
}

async function generateEvidence() {
  if (inferencePending) return;
  if (!selectedSpot) {
    setStatus("Select a tissue spot before generating evidence.", true);
    return;
  }
  const mpp = Number(mppInput.value);
  if (!Number.isFinite(mpp) || mpp <= 0 || LOCAL_DIAMETER_UM / mpp < 4) {
    setStatus("Enter an image scale that resolves the 55 µm spot.", true);
    return;
  }
  const selection = captureSelection();
  inferenceAttempt += 1;
  showSpotView(false);
  setBusy(true);
  showRunPhase("Checking availability", "Checking whether the model can accept this spot.", "Checking…");
  try {
    await waitForHistAgentService({
      shouldContinue: () => isCurrentSelection(selection),
      onRateLimit: (seconds) => {
        if (isCurrentSelection(selection)) showRunPhase("Waiting for the model", `The model host is busy. Checking again in ${seconds} seconds before submitting your spot.`, "Waiting…");
      },
      onStarting: () => {
        if (isCurrentSelection(selection)) showRunPhase("Starting the model", "The model service is waking up. Analysis will start when it is ready. Loading can take a few minutes.", "Waiting…");
      }
    });
    if (!isCurrentSelection(selection)) return;
    showRunPhase("Preparing tissue views", "Preparing local and contextual crops from the selected spot.", "Preparing…");
    const localCanvas = canvasCrop(selection.spot.x, selection.spot.y, LOCAL_DIAMETER_UM);
    // Training stored the four-times context field at 256 px; the released
    // inference transform then applies its 224 px center crop.
    const contextCanvas = canvasCrop(selection.spot.x, selection.spot.y, CONTEXT_DIAMETER_UM, 256);
    const [localBlob, contextBlob] = await Promise.all([
      canvasBlob(localCanvas),
      canvasBlob(contextCanvas)
    ]);
    // Image preparation and inference can finish after the user changes the
    // selection. Such a response must never become the new spot's evidence.
    if (!isCurrentSelection(selection)) return;
    showRunPhase("Generating evidence card", "Requesting ranked genes for the selected spot.", "Generating card…");
    const outputs = await generateHistAgentReadout({
      localBlob,
      contextBlob,
      localName: `${selection.spot.id}_local.png`,
      contextName: `${selection.spot.id}_context.png`,
      species: selection.species,
      organ: selection.organ,
      topK: 50
    });
    if (!isCurrentSelection(selection)) return;
    const genes = parseGenes(outputs?.[0], outputs?.[1]);
    if (!genes.length) throw new Error("HistAgent returned no ranked genes for this spot");
    const evidence = buildEvidence(genes, {
      selection,
      source: "HistAgent ranked molecular readout"
    });
    renderEvidence(evidence, "Generated");
    setStatus(`${genes.length} ranked genes generated.`);
  } catch (error) {
    console.error(error);
    if (!isCurrentSelection(selection)) return;
    clearEvidenceForSelection();
    setStatus(`${(error.message || "Spot inference is temporarily unavailable").replace(/[.。]\s*$/, "")}. Your spot selection is saved on this page.`, true);
  } finally {
    setBusy(false);
  }
}

function appendMessage(role, content) {
  const message = document.createElement("div");
  message.className = `atlas-message ${role}`;
  message.innerHTML = `
    <span>${role === "user" ? "User" : "HistAgent"}</span>
    <p>${escapeHtml(content).replaceAll("\n", "<br>")}</p>
  `;
  chatLog.append(message);
  chatLog.scrollTop = chatLog.scrollHeight;
  return message;
}

function chatServiceError(error) {
  const message = String(error?.message || "").trim();
  if (error?.code === "gpu_quota_exhausted" || (error?.code !== "backend_rate_limited" && /额度|quota/i.test(message))) {
    return `${message || "The public GPU allowance is temporarily unavailable."} Your evidence card is preserved.`;
  }
  return message || "The reasoning service could not answer this question. Please retry.";
}

async function submitChat(message, appendUser = true) {
  if (!currentEvidence || activeChatRequest) return;
  const request = {
    evidence: currentEvidence,
    selection: captureSelection(),
    history: chatHistory.slice()
  };
  activeChatRequest = request;
  const isCurrentRequest = () => activeChatRequest === request
    && currentEvidence === request.evidence
    && isCurrentSelection(request.selection);
  if (appendUser) appendMessage("user", message);
  const pendingMessage = appendMessage(
    "assistant",
    "Analyzing the selected molecular and spatial evidence…"
  );
  pendingMessage.classList.add("pending");
  chatInput.value = "";
  chatButton.disabled = true;
  try {
    const outputs = await callHistAgentService("reasoning", "answer_atlas_question", [
      message,
      request.history,
      request.evidence
    ]);
    if (!isCurrentRequest()) return;
    if (!Array.isArray(outputs?.[1])) {
      throw new Error("The reasoning service returned an invalid response. Please retry.");
    }
    const nextHistory = outputs[1];
    const last = nextHistory.at(-1);
    if (last?.role !== "assistant" || typeof last?.content !== "string" || !last.content.trim()) {
      throw new Error("The reasoning service returned no answer. Please retry.");
    }
    chatHistory = nextHistory;
    const answer = last.content.trim();
    pendingMessage.querySelector("p").innerHTML = escapeHtml(answer).replaceAll("\n", "<br>");
    pendingMessage.classList.remove("pending");
  } catch (error) {
    console.error(error);
    if (!isCurrentRequest()) return;
    pendingMessage.querySelector("p").textContent = chatServiceError(error);
    pendingMessage.classList.remove("pending");
    pendingMessage.classList.add("error");
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "histagent-chat-retry";
    retry.textContent = "Retry";
    retry.addEventListener("click", () => {
      if (activeChatRequest || currentEvidence !== request.evidence || !isCurrentSelection(request.selection)) return;
      pendingMessage.remove();
      submitChat(message, false);
    });
    pendingMessage.append(retry);
  } finally {
    if (activeChatRequest === request) {
      activeChatRequest = null;
      chatButton.disabled = !currentEvidence;
    }
  }
}

async function loadExampleManifest() {
  if (!exampleManifest) {
    const response = await fetch(EXAMPLE_MANIFEST_URL);
    if (!response.ok) {
      throw new Error(`Could not load the example spot manifest (${response.status})`);
    }
    exampleManifest = await response.json();
    if (!Array.isArray(exampleManifest.spots) || !exampleManifest.spots.length) {
      throw new Error("The example spot manifest contains no tissue spots");
    }
  }
}

async function isExampleImage(file) {
  if (file.size !== 2514500 || !globalThis.crypto?.subtle) return false;
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  return hex === "9536c3c64f21e1bbdde6d73df5e3eee4932f6bf3108caffc52ca7ed55bc83e23";
}

async function setSourceImage(file) {
  if (!file) return;
  if (file.size > 25 * 1024 * 1024) {
    setStatus("Choose an image smaller than 25 MB for the online workbench.", true);
    return;
  }
  if (!file.type.startsWith("image/")) {
    setStatus("Choose a PNG, JPEG or WebP tissue image.", true);
    return;
  }
  const revision = ++sourceRevision;
  let matchedExample = false;
  try {
    if (await isExampleImage(file)) {
      await loadExampleManifest();
      matchedExample = true;
    }
  } catch {
    // A locally readable image can still use the ordinary upload workflow.
  }
  if (revision !== sourceRevision) return;
  if (sourceUrl.startsWith("blob:")) URL.revokeObjectURL(sourceUrl);
  sourceFile = file;
  sourceUrl = URL.createObjectURL(file);
  sourceLabel = file.name || "Uploaded tissue image";
  isDefaultExample = matchedExample;
  mppInput.readOnly = matchedExample;
  mppInput.value = matchedExample ? Number(exampleManifest.mpp).toFixed(4) : "0.50";
  if (matchedExample) {
    speciesInput.value = exampleManifest.species;
    organInput.value = exampleManifest.organ;
  }
  tissueImage.src = sourceUrl;
  clearSpotSelection();
  setWorkflowStep("image");
  setStatus(matchedExample ? "Example image loaded with its Visium coordinates." : "Image loaded. Select its scale and choose a spot.");
}

async function loadAtlasImageQuery() {
  let payload = null;
  try {
    payload = JSON.parse(window.sessionStorage.getItem(ATLAS_IMAGE_QUERY_KEY) || "null");
  } catch (_error) {
    payload = null;
  }
  if (!payload?.dataUrl) return false;
  const response = await fetch(payload.dataUrl);
  const blob = await response.blob();
  const file = new File(
    [blob],
    payload.name || "atlas-query-image.jpg",
    { type: blob.type || payload.type || "image/jpeg" }
  );
  await setSourceImage(file);
  speciesInput.value = ["human", "mouse", "unknown"].includes(payload.species)
    ? payload.species
    : "human";
  organInput.value = [...organInput.options].some((option) => option.value === payload.organ)
    ? payload.organ
    : "Unknown";
  try {
    window.sessionStorage.removeItem(ATLAS_IMAGE_QUERY_KEY);
  } catch (_error) {
    // The uploaded image is already loaded in memory.
  }
  setStatus("Atlas query image loaded. Confirm its scale, select a spot and analyze it with HistAgent.");
  return true;
}

async function resetExample() {
  clearSpotSelection();
  setStatus("Loading the GSM5924036 example and its official Visium coordinates.");
  const revision = ++sourceRevision;
  await loadExampleManifest();
  if (revision !== sourceRevision) return;
  if (sourceUrl.startsWith("blob:")) URL.revokeObjectURL(sourceUrl);
  sourceFile = null;
  sourceUrl = exampleManifest.image_url;
  sourceLabel = exampleManifest.title;
  isDefaultExample = true;
  mppInput.value = Number(exampleManifest.mpp).toFixed(4);
  mppInput.readOnly = true;
  speciesInput.value = exampleManifest.species;
  organInput.value = exampleManifest.organ;
  if (tissueImage.getAttribute("src") === sourceUrl && tissueImage.complete) {
    onImageReady();
  } else {
    tissueImage.src = sourceUrl;
  }
  if (selectedSpot) setStatus("Use the selected example spot or choose another spot on the tissue.");
}

function onImageReady() {
  clearSpotSelection();
  tissueStage.style.setProperty(
    "--histagent-image-ratio",
    `${tissueImage.naturalWidth} / ${tissueImage.naturalHeight}`
  );
  resetViewer();
  createSpots(false);
}

fileInput.addEventListener("change", () => setSourceImage(fileInput.files?.[0]));
["dragenter", "dragover"].forEach((eventName) => {
  uploadZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    uploadZone.setAttribute("data-dragging", "true");
  });
});
["dragleave", "drop"].forEach((eventName) => {
  uploadZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    uploadZone.removeAttribute("data-dragging");
  });
});
uploadZone.addEventListener("drop", (event) => setSourceImage(event.dataTransfer?.files?.[0]));
exampleButton.addEventListener("click", () => {
  resetExample().catch((error) => setStatus(error.message, true));
});
tissueImage.addEventListener("load", onImageReady);
mppInput.addEventListener("input", () => {
  clearEvidenceForSelection();
  createSpots(false);
  if (selectedSpot) setStatus("Image scale changed. Regenerate evidence for the selected spot.");
});
speciesInput.addEventListener("change", () => {
  clearEvidenceForSelection();
  setStatus("Species changed. Regenerate evidence for the selected spot.");
});
organInput.addEventListener("change", () => {
  clearEvidenceForSelection();
  setStatus("Organ changed. Regenerate evidence for the selected spot.");
});

zoomInButton.addEventListener("click", () => setViewerZoom(viewerZoom * 1.5));
zoomOutButton.addEventListener("click", () => setViewerZoom(viewerZoom / 1.5));
zoomResetButton.addEventListener("click", resetViewer);

tissueStage.addEventListener("wheel", (event) => {
  if (!event.ctrlKey && !event.metaKey) return;
  event.preventDefault();
  const bounds = tissueStage.getBoundingClientRect();
  const factor = Math.exp(-event.deltaY * 0.0015);
  setViewerZoom(
    viewerZoom * factor,
    event.clientX - bounds.left,
    event.clientY - bounds.top
  );
}, { passive: false });

tissueStage.addEventListener("dblclick", (event) => {
  if (event.target.closest(".histagent-map-tools")) return;
  const bounds = tissueStage.getBoundingClientRect();
  setViewerZoom(
    viewerZoom >= 4 ? MIN_VIEWER_ZOOM : viewerZoom * 1.75,
    event.clientX - bounds.left,
    event.clientY - bounds.top
  );
});

tissueStage.addEventListener("pointerdown", (event) => {
  if (viewerZoom <= MIN_VIEWER_ZOOM || event.button !== 0) return;
  if (event.target.closest(".histagent-map-tools")) return;
  dragState = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    panX: viewerPanX,
    panY: viewerPanY,
    moved: false
  };
  tissueStage.setPointerCapture(event.pointerId);
  tissueStage.dataset.dragging = "true";
});

tissueStage.addEventListener("pointermove", (event) => {
  if (!dragState || dragState.pointerId !== event.pointerId) return;
  if (Math.abs(event.clientX - dragState.startX) + Math.abs(event.clientY - dragState.startY) > 4) {
    dragState.moved = true;
  }
  viewerPanX = dragState.panX + event.clientX - dragState.startX;
  viewerPanY = dragState.panY + event.clientY - dragState.startY;
  applyViewerTransform();
});

function finishViewerDrag(event) {
  if (!dragState || dragState.pointerId !== event.pointerId) return;
  if (tissueStage.hasPointerCapture(event.pointerId)) {
    tissueStage.releasePointerCapture(event.pointerId);
  }
  const moved = dragState.moved;
  dragState = null;
  tissueStage.removeAttribute("data-dragging");
  if (moved) {
    suppressNextSpotClick = true;
    window.setTimeout(() => { suppressNextSpotClick = false; }, 0);
  }
}

tissueStage.addEventListener("pointerup", finishViewerDrag);
tissueStage.addEventListener("pointercancel", finishViewerDrag);

// Pointer capture moves the click target to the stage while the viewer is
// zoomed. Listen on the stage so spot selection remains available after zoom,
// while still ignoring toolbar clicks and completed pan gestures.
tissueStage.addEventListener("click", (event) => {
  if (event.target.closest(".histagent-map-tools")) return;
  if (suppressNextSpotClick) return;
  const spot = nearestSpotAtPoint(eventPointOnSpotCanvas(event));
  if (spot) selectSpot(spot);
});

spotGrid.addEventListener("keydown", (event) => {
  const directions = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1]
  };
  const direction = directions[event.key];
  if (!direction) return;
  event.preventDefault();
  const spot = directionalSpot(direction[0], direction[1]);
  if (spot) selectSpot(spot);
});

const divider = document.querySelector("#ha-pane-divider");
const workspace = document.querySelector(".histagent-workspace");
let chatWidth = 39;
let drag = null;

function sizeConversation(percent) {
  chatWidth = Math.min(48, Math.max(30, percent));
  workspace.style.setProperty("--chat-width", chatWidth + "%");
  divider.setAttribute("aria-valuenow", String(Math.round(chatWidth)));
  divider.setAttribute("aria-valuetext", Math.round(chatWidth) + "% conversation width");
}

divider.addEventListener("pointerdown", event => {
  if (event.button !== 0 || drag) return;
  drag = { id: event.pointerId, x: event.clientX, start: chatWidth };
  divider.setPointerCapture(event.pointerId);
});
divider.addEventListener("pointermove", event => {
  if (drag?.id !== event.pointerId) return;
  sizeConversation(drag.start + 100 * (drag.x - event.clientX) / workspace.clientWidth);
});
divider.addEventListener("lostpointercapture", () => { drag = null; });
divider.addEventListener("keydown", event => {
  const sizes = { ArrowLeft: chatWidth + 2, ArrowRight: chatWidth - 2, Home: 30, End: 48 };
  if (!Object.hasOwn(sizes, event.key)) return;
  event.preventDefault();
  sizeConversation(sizes[event.key]);
});

function redrawViewer() {
  applyViewerTransform();
  renderSpots();
}
if (typeof ResizeObserver === "function") {
  new ResizeObserver(redrawViewer).observe(tissueStage);
} else {
  window.addEventListener("resize", redrawViewer);
}
generateButton.addEventListener("click", generateEvidence);

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const message = chatInput.value.trim();
  if (message && currentEvidence) submitChat(message);
});

chatInput.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || event.shiftKey) return;
  if (event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  if (!chatButton.disabled) chatForm.requestSubmit();
});

document.querySelectorAll("#histagent-suggestions button").forEach((button) => {
  button.addEventListener("click", () => {
    chatInput.value = button.textContent;
    chatInput.focus();
  });
});

loadAtlasImageQuery()
  .then((loaded) => loaded ? null : resetExample())
  .catch((error) => {
    console.error(error);
    return resetExample();
  })
  .then(() => waitForTissueImage())
  .then(() => checkInitialServiceAvailability())
  .catch((error) => setStatus(error.message, true));
