/* Product Shot - Main App Logic */

// ----- State -----
const state = {
  apiKey: localStorage.getItem('ps_apiKey') || '',
  brand: localStorage.getItem('ps_brand') || '',
  stream: null,
  capturedImage: null,    // dataURL of original photo
  removedBgImage: null,   // dataURL of background-removed image (transparent)
  product: null,          // { name, description, specs: [{key,value}] }
  thumbDataUrl: null,
  detailDataUrl: null,
};

// ----- DOM -----
const $ = (id) => document.getElementById(id);
const screens = {
  capture: $('screen-capture'),
  processing: $('screen-processing'),
  result: $('screen-result'),
};

// ----- Utils -----
function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[name].classList.add('active');
  // Update step indicators
  const stepMap = { capture: 1, processing: 2, result: 3 };
  document.querySelectorAll('.step').forEach(el => {
    const step = parseInt(el.dataset.step);
    el.classList.remove('active', 'done');
    if (step < stepMap[name]) el.classList.add('done');
    else if (step === stepMap[name]) el.classList.add('active');
  });
}

function toast(msg, ms=2400) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('active');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('active'), ms);
}

function setLoader(text, sub) {
  $('loaderText').textContent = text;
  if (sub !== undefined) $('loaderSub').textContent = sub;
}

// Convert dataURL to base64 (no prefix) and media type
function parseDataUrl(dataUrl) {
  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!m) throw new Error('Invalid data URL');
  return { mediaType: m[1], base64: m[2] };
}

// Resize an image dataURL to a max dimension while keeping aspect ratio
async function resizeImage(dataUrl, maxDim = 1600, mime = 'image/jpeg', quality = 0.9) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (Math.max(width, height) > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL(mime, quality));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

async function fileToDataUrl(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

// ----- Settings Modal -----
function openSettings() {
  $('apiKeyInput').value = state.apiKey;
  $('brandName').value = state.brand;
  $('modalBg').classList.add('active');
  $('settingsModal').classList.add('active');
}
function closeSettings() {
  $('modalBg').classList.remove('active');
  $('settingsModal').classList.remove('active');
}
$('settingsBtn').addEventListener('click', openSettings);
$('modalBg').addEventListener('click', closeSettings);
$('closeModalBtn').addEventListener('click', closeSettings);
$('saveSettingsBtn').addEventListener('click', () => {
  state.apiKey = $('apiKeyInput').value.trim();
  state.brand = $('brandName').value.trim();
  localStorage.setItem('ps_apiKey', state.apiKey);
  localStorage.setItem('ps_brand', state.brand);
  closeSettings();
  toast('저장되었습니다');
  updateApiHint();
});

function updateApiHint() {
  $('apiHint').style.display = state.apiKey ? 'none' : 'block';
}
updateApiHint();

// ----- Camera -----
const video = $('video');
const previewImg = $('previewImg');
const placeholder = $('capturePlaceholder');
const frameCorners = $('frameCorners');

async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1920 } },
      audio: false,
    });
    state.stream = stream;
    video.srcObject = stream;
    video.style.display = 'block';
    placeholder.style.display = 'none';
    previewImg.style.display = 'none';
    frameCorners.style.display = 'block';
    $('initialControls').style.display = 'none';
    $('previewControls').style.display = 'none';
    $('liveControls').style.display = 'flex';
  } catch (err) {
    console.error(err);
    toast('카메라를 사용할 수 없습니다. 갤러리를 이용해주세요.');
  }
}

function stopCamera() {
  if (state.stream) {
    state.stream.getTracks().forEach(t => t.stop());
    state.stream = null;
  }
  video.srcObject = null;
  video.style.display = 'none';
}

function captureFromVideo() {
  const canvas = document.createElement('canvas');
  const w = video.videoWidth;
  const h = video.videoHeight;
  canvas.width = w; canvas.height = h;
  canvas.getContext('2d').drawImage(video, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.92);
}

function showPreview(dataUrl) {
  state.capturedImage = dataUrl;
  previewImg.src = dataUrl;
  previewImg.style.display = 'block';
  video.style.display = 'none';
  placeholder.style.display = 'none';
  frameCorners.style.display = 'none';
  $('initialControls').style.display = 'none';
  $('liveControls').style.display = 'none';
  $('previewControls').style.display = 'flex';
}

function resetCapture() {
  state.capturedImage = null;
  previewImg.style.display = 'none';
  video.style.display = 'none';
  placeholder.style.display = 'block';
  frameCorners.style.display = 'none';
  $('initialControls').style.display = 'flex';
  $('liveControls').style.display = 'none';
  $('previewControls').style.display = 'none';
}

$('cameraBtn').addEventListener('click', startCamera);
$('cancelCamBtn').addEventListener('click', () => { stopCamera(); resetCapture(); });
$('shootBtn').addEventListener('click', () => {
  const dataUrl = captureFromVideo();
  stopCamera();
  showPreview(dataUrl);
});
$('retakeBtn').addEventListener('click', resetCapture);
$('galleryBtn').addEventListener('click', () => $('fileInput').click());
$('fileInput').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const dataUrl = await fileToDataUrl(f);
  showPreview(dataUrl);
  e.target.value = '';
});

// ----- Analyze flow -----
$('analyzeBtn').addEventListener('click', async () => {
  if (!state.apiKey) {
    toast('먼저 설정에서 API 키를 입력해주세요');
    openSettings();
    return;
  }
  if (!state.capturedImage) return;
  showScreen('processing');
  try {
    setLoader('이미지를 준비하는 중...', '크기를 최적화하고 있어요.');
    const resized = await resizeImage(state.capturedImage, 1600, 'image/jpeg', 0.88);

    setLoader('상품을 분석하는 중...', 'Claude AI가 이미지를 살펴보고 있어요.');
    state.product = await analyzeProductWithClaude(resized);

    setLoader('배경을 제거하는 중...', '처음 한 번은 모델 다운로드로 시간이 걸려요 (~30초).');
    state.removedBgImage = await removeBackgroundLocal(state.capturedImage);

    setLoader('이미지를 합성하는 중...', '썸네일과 상세페이지를 만들고 있어요.');
    state.thumbDataUrl = await renderThumbnail(state.removedBgImage);
    state.detailDataUrl = await renderDetailPage(state.removedBgImage, state.product);

    populateResult();
    showScreen('result');
  } catch (err) {
    console.error(err);
    toast('오류: ' + (err.message || '알 수 없는 오류'));
    showScreen('capture');
  }
});

// ----- Claude API -----
async function analyzeProductWithClaude(dataUrl) {
  const { mediaType, base64 } = parseDataUrl(dataUrl);
  const prompt = `이 이미지에 보이는 상품을 분석해주세요. 다음 JSON 형식으로만 응답해주세요. 다른 설명이나 마크다운 fence는 포함하지 마세요.

{
  "name": "상품명 (간결하고 매력적으로, 30자 이내)",
  "description": "상품 설명 (특징과 장점을 자연스러운 문장으로, 80~150자)",
  "specs": [
    {"key": "카테고리", "value": "..."},
    {"key": "주요 소재", "value": "..."},
    {"key": "색상", "value": "..."},
    {"key": "사이즈/용량", "value": "..."},
    {"key": "특징", "value": "..."}
  ]
}

specs 항목은 보이는 정보를 바탕으로 5개를 채워주세요. 확실하지 않은 항목은 합리적인 추정으로 작성해도 됩니다. 모든 텍스트는 한국어로 작성하세요.`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': state.apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-5',
      max_tokens: 1024,
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
          { type: 'text', text: prompt }
        ]
      }]
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    let msg = `API 오류 (${res.status})`;
    try {
      const j = JSON.parse(errText);
      if (j.error?.message) msg += ': ' + j.error.message;
    } catch {}
    throw new Error(msg);
  }

  const data = await res.json();
  const text = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('').trim();
  // Strip code fences if any
  let json = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  // Try to find first { ... last }
  const first = json.indexOf('{');
  const last = json.lastIndexOf('}');
  if (first >= 0 && last > first) json = json.slice(first, last+1);
  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    console.error('Parse fail. Raw:', text);
    throw new Error('AI 응답을 파싱할 수 없습니다');
  }
  // Sanitize
  parsed.name = String(parsed.name || '상품명').slice(0, 60);
  parsed.description = String(parsed.description || '');
  parsed.specs = Array.isArray(parsed.specs) ? parsed.specs.slice(0, 8).filter(s => s && s.key && s.value) : [];
  return parsed;
}

// ----- Background Removal (local, browser-side) -----
let bgRemovalModule = null;
async function loadBgRemoval() {
  if (bgRemovalModule) return bgRemovalModule;
  // Use ESM CDN
  bgRemovalModule = await import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm');
  return bgRemovalModule;
}

async function removeBackgroundLocal(dataUrl) {
  // Convert dataURL -> Blob for the lib
  const blob = await (await fetch(dataUrl)).blob();
  try {
    const mod = await loadBgRemoval();
    const removeBackground = mod.removeBackground || mod.default;
    const outBlob = await removeBackground(blob, {
      output: { format: 'image/png', quality: 0.9 },
      // model: 'isnet_fp16', // default works
    });
    return await blobToDataUrl(outBlob);
  } catch (err) {
    console.warn('Background removal failed, falling back:', err);
    // Fallback: return original image (no transparency)
    toast('배경 제거 실패, 원본 이미지로 진행');
    return dataUrl;
  }
}

function blobToDataUrl(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
}

// ----- Image generation: Thumbnail (1:1 white bg) -----
async function renderThumbnail(productImgDataUrl) {
  const SIZE = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE; canvas.height = SIZE;
  const ctx = canvas.getContext('2d');

  // Pure white background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Subtle floor shadow
  const img = await loadImg(productImgDataUrl);
  // Trim transparent margins for centering
  const trimmed = trimTransparent(img);
  const tImg = await loadImg(trimmed.dataUrl);

  // Fit product into ~80% of canvas, centered, with shadow
  const padding = SIZE * 0.10;
  const maxW = SIZE - padding * 2;
  const maxH = SIZE - padding * 2;
  const scale = Math.min(maxW / tImg.width, maxH / tImg.height);
  const w = tImg.width * scale;
  const h = tImg.height * scale;
  const x = (SIZE - w) / 2;
  const y = (SIZE - h) / 2;

  // Soft drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.15)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 14;
  ctx.drawImage(tImg, x, y, w, h);
  ctx.restore();

  return canvas.toDataURL('image/png');
}

// ----- Image generation: Detail Page -----
async function renderDetailPage(productImgDataUrl, product) {
  const W = 1080;
  // Compute height dynamically based on text
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  // Fonts (assume Fraunces+Inter loaded by document; fallback otherwise)
  const headerFont = `'Fraunces', Georgia, serif`;
  const bodyFont = `'Inter', -apple-system, sans-serif`;

  // Pre-measure text blocks
  // We'll build sections: brand (optional), product name, hero image, description, specs
  const margin = 80;
  const innerW = W - margin * 2;

  // Wrap text helper
  function wrapText(text, font, maxWidth) {
    ctx.font = font;
    const words = text.split('');
    const lines = [];
    let line = '';
    for (let i = 0; i < words.length; i++) {
      const test = line + words[i];
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        lines.push(line);
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  // Layout calculations
  const brandText = state.brand || '';
  const brandHeight = brandText ? 36 : 0;
  const nameLines = wrapText(product.name, `600 56px ${headerFont}`, innerW);
  const nameHeight = nameLines.length * 64;
  const descLines = wrapText(product.description, `400 26px ${bodyFont}`, innerW);
  const descHeight = descLines.length * 38;

  // Hero image dimensions (fit to width, preserve ratio, max ratio 4:5)
  const heroImg = await loadImg(productImgDataUrl);
  const trimmed = trimTransparent(heroImg);
  const tImg = await loadImg(trimmed.dataUrl);
  const heroBoxW = innerW;
  const heroBoxH = innerW * 1.0; // square hero
  const heroScale = Math.min(heroBoxW / tImg.width, heroBoxH / tImg.height) * 0.85;
  const heroDrawW = tImg.width * heroScale;
  const heroDrawH = tImg.height * heroScale;

  // Spec rows
  const specRowH = 60;
  const specsHeight = (product.specs?.length || 0) * specRowH + 40;

  // Total height
  const top = 60;
  const gapAfterBrand = brandText ? 30 : 0;
  const gapAfterName = 30;
  const heroTop = 30;
  const heroBottom = 50;
  const sectionGap = 50;
  const bottom = 80;

  const H = top + brandHeight + gapAfterBrand + nameHeight + gapAfterName +
            heroTop + heroBoxH + heroBottom +
            descHeight + sectionGap +
            specsHeight + bottom;

  canvas.width = W;
  canvas.height = Math.round(H);

  // ---- Draw ----
  // Warm cream background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#f5f1ea');
  bg.addColorStop(1, '#ebe5d8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle noise / decorative top stripe
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(0, 0, W, 6);

  let y = top;

  // Brand
  if (brandText) {
    ctx.font = `500 14px ${bodyFont}`;
    ctx.fillStyle = '#57544c';
    ctx.textBaseline = 'top';
    const upper = brandText.toUpperCase();
    // letter-spaced
    ctx.save();
    const letters = upper.split('');
    let cx = margin;
    const spacing = 4;
    letters.forEach(ch => {
      ctx.fillText(ch, cx, y + 6);
      cx += ctx.measureText(ch).width + spacing;
    });
    ctx.restore();
    y += brandHeight + gapAfterBrand;
  }

  // Product name
  ctx.fillStyle = '#1a1a1a';
  ctx.font = `600 56px ${headerFont}`;
  ctx.textBaseline = 'top';
  nameLines.forEach((line, i) => {
    ctx.fillText(line, margin, y + i * 64);
  });
  y += nameHeight + gapAfterName;

  // Decorative line
  ctx.strokeStyle = '#c8553d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(margin, y);
  ctx.lineTo(margin + 60, y);
  ctx.stroke();
  y += heroTop;

  // Hero image card
  const heroCardX = margin;
  const heroCardY = y;
  // White rounded card
  drawRoundedRect(ctx, heroCardX, heroCardY, innerW, heroBoxH, 24);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Draw product centered in card with shadow
  const heroX = heroCardX + (innerW - heroDrawW) / 2;
  const heroY = heroCardY + (heroBoxH - heroDrawH) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.18)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 16;
  ctx.drawImage(tImg, heroX, heroY, heroDrawW, heroDrawH);
  ctx.restore();

  y += heroBoxH + heroBottom;

  // Description
  ctx.fillStyle = '#1a1a1a';
  ctx.font = `400 26px ${bodyFont}`;
  descLines.forEach((line, i) => {
    ctx.fillText(line, margin, y + i * 38);
  });
  y += descHeight + sectionGap;

  // Specs section
  // Section label
  ctx.fillStyle = '#57544c';
  ctx.font = `500 14px ${bodyFont}`;
  const specLabel = 'SPECIFICATIONS';
  let cx = margin;
  specLabel.split('').forEach(ch => {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + 3;
  });
  y += 30;

  // Spec rows
  ctx.strokeStyle = '#d8d2c2';
  ctx.lineWidth = 1;
  (product.specs || []).forEach((spec, i) => {
    // Top border for each row
    ctx.beginPath();
    ctx.moveTo(margin, y);
    ctx.lineTo(W - margin, y);
    ctx.stroke();

    ctx.fillStyle = '#57544c';
    ctx.font = `500 22px ${bodyFont}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.key, margin + 8, y + specRowH / 2);

    ctx.fillStyle = '#1a1a1a';
    ctx.font = `400 22px ${bodyFont}`;
    // Right-aligned value, but truncate if too long
    const maxValW = innerW - 280;
    let val = spec.value;
    if (ctx.measureText(val).width > maxValW) {
      while (val.length > 1 && ctx.measureText(val + '…').width > maxValW) val = val.slice(0, -1);
      val += '…';
    }
    const valW = ctx.measureText(val).width;
    ctx.fillText(val, W - margin - valW - 8, y + specRowH / 2);

    y += specRowH;
  });
  // Closing border
  ctx.beginPath();
  ctx.moveTo(margin, y);
  ctx.lineTo(W - margin, y);
  ctx.stroke();

  return canvas.toDataURL('image/png');
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImg(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

// Trim transparent edges of an image (for tightly cropping the product)
function trimTransparent(img) {
  const canvas = document.createElement('canvas');
  canvas.width = img.width; canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  let data;
  try {
    data = ctx.getImageData(0, 0, img.width, img.height);
  } catch {
    return { dataUrl: canvas.toDataURL('image/png'), bounds: { x:0, y:0, w: img.width, h: img.height } };
  }
  const { data: pixels, width, height } = data;
  let minX = width, minY = height, maxX = 0, maxY = 0;
  let found = false;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = pixels[(y * width + x) * 4 + 3];
      if (a > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }
  if (!found) return { dataUrl: canvas.toDataURL('image/png'), bounds: { x:0, y:0, w: width, h: height } };
  const pad = 4;
  minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad); maxY = Math.min(height - 1, maxY + pad);
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  out.getContext('2d').drawImage(canvas, minX, minY, w, h, 0, 0, w, h);
  return { dataUrl: out.toDataURL('image/png'), bounds: { x: minX, y: minY, w, h } };
}

// ----- Result population -----
function populateResult() {
  $('prodName').value = state.product.name;
  $('prodDesc').value = state.product.description;
  const list = $('specsList');
  list.innerHTML = '';
  (state.product.specs || []).forEach((spec, i) => {
    const row = document.createElement('div');
    row.className = 'spec-row';
    row.innerHTML = `
      <input class="editable k" data-i="${i}" data-f="key" value="${escapeHtml(spec.key)}" />
      <input class="editable v" data-i="${i}" data-f="value" value="${escapeHtml(spec.value)}" />
    `;
    list.appendChild(row);
  });
  // Bind edits
  document.querySelectorAll('#specsList .editable').forEach(inp => {
    inp.addEventListener('input', (e) => {
      const i = +e.target.dataset.i;
      const f = e.target.dataset.f;
      if (state.product.specs[i]) state.product.specs[i][f] = e.target.value;
    });
  });

  $('prodName').oninput = (e) => state.product.name = e.target.value;
  $('prodDesc').oninput = (e) => state.product.description = e.target.value;

  // Preview images
  const thumbPrev = $('thumbPreview');
  thumbPrev.innerHTML = `<img src="${state.thumbDataUrl}" alt="thumbnail" />`;
  const detailPrev = $('detailPreview');
  detailPrev.innerHTML = `<img src="${state.detailDataUrl}" alt="detail" />`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// ----- Downloads -----
function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

$('dlThumb').addEventListener('click', () => {
  if (!state.thumbDataUrl) return;
  const safeName = (state.product?.name || 'product').replace(/[^a-zA-Z0-9가-힣]/g, '_').slice(0, 30);
  downloadDataUrl(state.thumbDataUrl, `${safeName}_thumb.png`);
  toast('썸네일 저장됨');
});

$('dlDetail').addEventListener('click', () => {
  if (!state.detailDataUrl) return;
  const safeName = (state.product?.name || 'product').replace(/[^a-zA-Z0-9가-힣]/g, '_').slice(0, 30);
  downloadDataUrl(state.detailDataUrl, `${safeName}_detail.png`);
  toast('상세페이지 저장됨');
});

$('regenBtn').addEventListener('click', async () => {
  toast('상세페이지를 다시 만들고 있어요...');
  state.detailDataUrl = await renderDetailPage(state.removedBgImage, state.product);
  $('detailPreview').innerHTML = `<img src="${state.detailDataUrl}" alt="detail" />`;
  toast('완료!');
});

$('restartBtn').addEventListener('click', () => {
  resetCapture();
  showScreen('capture');
});

// Cleanup camera on page hide
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopCamera();
});
window.addEventListener('beforeunload', stopCamera);
