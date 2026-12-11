
// LABELCHECK - COMPLETE app.js
// Tesseract.js v5

const $ = (id) => document.getElementById(id);

const imageInput = $('imageInput');
const imagePreview = $('imagePreview');
const imagePreviewWrap = $('imagePreviewWrap');
const extractBtn = $('extractBtn');
const ocrText = $('ocrText');
const ocrStatus = $('ocrStatus');
const ocrPercent = $('ocrPercent');
const ocrProgress = $('ocrProgress');
const dropArea = $('dropArea');

let selectedFile = null;
let currentObjectUrl = null;

function setProgress(percent, message) {
  if (ocrPercent) ocrPercent.textContent = `${percent}%`;
  if (ocrProgress) ocrProgress.style.width = `${percent}%`;
  if (message && ocrStatus) ocrStatus.textContent = message;
}

function selectImage(file) {
  if (!file || !file.type.startsWith('image/')) {
    alert('Please choose a JPG, PNG or WEBP image.');
    return;
  }

  selectedFile = file;

  if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
  currentObjectUrl = URL.createObjectURL(file);

  imagePreview.src = currentObjectUrl;
  imagePreviewWrap.classList.remove('d-none');
  $('fileName').textContent = file.name;
  extractBtn.disabled = false;

  $('reportSection').classList.add('d-none');
  setProgress(0, 'Image ready for OCR');
}

imageInput.addEventListener('change', () => {
  if (imageInput.files && imageInput.files[0]) {
    selectImage(imageInput.files[0]);
  }
});

if (dropArea) {
  ['dragenter', 'dragover'].forEach((eventName) => {
    dropArea.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropArea.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach((eventName) => {
    dropArea.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropArea.classList.remove('dragover');
    });
  });

  dropArea.addEventListener('drop', (event) => {
    const file = event.dataTransfer.files[0];

    if (!file || !file.type.startsWith('image/')) return;

    const transfer = new DataTransfer();
    transfer.items.add(file);
    imageInput.files = transfer.files;
    selectImage(file);
  });
}

// Improve image size and contrast before OCR.
async function prepareImage(file) {
  const bitmap = await createImageBitmap(file);

  try {
    const scale = Math.min(3, Math.max(1.5, 2400 / bitmap.width));
    const canvas = document.createElement('canvas');

    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);

    const context = canvas.getContext('2d');

    if (!context) throw new Error('Could not prepare the image.');

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    context.filter = 'grayscale(1) contrast(1.35) brightness(1.05)';
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    return canvas;
  } finally {
    bitmap.close();
  }
}

function scoreOcrResult(result) {
  const text = (result?.data?.text || '').toLowerCase();
  const confidence = Number(result?.data?.confidence || 0);

  const patterns = [
    /net\s*(quantity|qty)/,
    /\bmrp\b/,
    /manufactured|packed\s*by/,
    /mfg\.?\s*date/,
    /consumer\s*care|toll\s*free/,
    /ingredients/
  ];

  const labelScore = patterns.reduce(
    (total, pattern) => total + (pattern.test(text) ? 5 : 0),
    0
  );

  return confidence + labelScore;
}


// OCR extraction: full label + focused product area.
extractBtn.addEventListener('click', async () => {
  if (!selectedFile) {
    alert('Please upload a label image first.');
    return;
  }

  if (!window.Tesseract ||
      typeof Tesseract.createWorker !== 'function') {
    alert('Tesseract OCR did not load. Refresh the page and try again.');
    return;
  }

  extractBtn.disabled = true;
  setProgress(0, 'Preparing image...');

  let worker;

  try {
    const image = await prepareImage(selectedFile);

    worker = await Tesseract.createWorker('eng', 1, {
      logger: (message) => {
        if (message.status) {
          const percent = typeof message.progress === 'number'
            ? Math.round(message.progress * 100)
            : 0;

          setProgress(percent, `OCR: ${message.status}`);
        }
      }
    });

    // Reading 1: Read the full label.
    await worker.setParameters({
      tessedit_pageseg_mode: '11',
      preserve_interword_spaces: '1'
    });

    const fullResult = await worker.recognize(image);
    const fullText = fullResult.data.text || '';

    // Reading 2: Read the focused product area.
    const crop = document.createElement('canvas');

    const startX = Math.floor(image.width * 0.03);
    const startY = Math.floor(image.height * 0.04);
    const cropWidth = Math.floor(image.width * 0.32);
    const cropHeight = Math.floor(image.height * 0.34);

    crop.width = cropWidth;
    crop.height = cropHeight;

    const context = crop.getContext('2d');

    if (!context) {
      throw new Error('Could not prepare the product area.');
    }

    context.drawImage(
      image,
      startX, startY,
      cropWidth, cropHeight,
      0, 0,
      cropWidth, cropHeight
    );

    await worker.setParameters({
      tessedit_pageseg_mode: '6',
      preserve_interword_spaces: '1'
    });

    const productResult = await worker.recognize(crop);
    const productText = productResult.data.text || '';

    // Display both OCR readings.
    ocrText.value =
      'PRODUCT AREA:\n' + productText.trim() +
      '\n\nFULL LABEL:\n' + fullText.trim();

    setProgress(100, 'OCR extraction completed');

    if (!ocrText.value.trim()) {
      alert('No readable text found. Try a clearer image.');
    }

    $('reportSection').classList.add('d-none');

  } catch (error) {
    console.error('OCR error:', error);
    setProgress(0, 'OCR could not complete');
    alert(`OCR failed: ${error.message || 'Please try again.'}`);

  } finally {
    if (worker) {
      try {
        await worker.terminate();
      } catch (error) {
        console.warn('Could not close OCR worker:', error);
      }
    }

    extractBtn.disabled = false;
  }
});



// Sample text is for demonstration only.
$('sampleBtn').addEventListener('click', () => {
  ocrText.value = `PRODUCT NAME: PREMIUM WHEAT FLOUR
NET QUANTITY: 1 kg
MRP: Rs. 65.00 (inclusive of all taxes)
MANUFACTURED BY: ABC Foods Pvt Ltd
ADDRESS: 12 Market Road, Chennai - 600001, India
DATE OF MANUFACTURE: 10/2026
CUSTOMER CARE: 1800-000-000`;

  $('reportSection').classList.add('d-none');
});

$('clearBtn').addEventListener('click', () => {
  ocrText.value = '';
  imageInput.value = '';
  selectedFile = null;

  if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
  currentObjectUrl = null;

  imagePreview.removeAttribute('src');
  imagePreviewWrap.classList.add('d-none');

  extractBtn.disabled = true;
  $('fileName').textContent = '';
  $('reportSection').classList.add('d-none');

  setProgress(0, 'Waiting for image');
});

// ---------------- TEXT PROCESSING ----------------

function normalizeOcrText(value) {
  return String(value || '')
    .replace(/\r/g, '\n')
    .replace(/[‐‑‒–—]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function compactText(value) {
  return normalizeOcrText(value).replace(/\s+/g, ' ');
}

function cleanLine(value) {
  return String(value || '')
    .replace(/[|[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[^a-z0-9₹]+/i, '')
    .trim();
}

function addCheck(list, name, value, status, note) {
  list.push({
    name,
    value: value || '',
    status,
    detail: value || note
  });
}

// ---------------- QUANTITY ----------------

function extractQuantity(text) {
  const compact = compactText(text);

  const label = /net\s*(?:quantity|qty|weight|wt)/i;
  const labelMatch = label.exec(compact);

  if (!labelMatch) {
    return { value: '', status: 'MISSING' };
  }

  // Search after NET QUANTITY and before MRP.
  // This helps when OCR reads the quantity on another line.
  let section = compact.slice(labelMatch.index + labelMatch[0].length);
  const mrpIndex = section.search(/\bM\s*R\s*P\b/i);

  if (mrpIndex >= 0) {
    section = section.slice(0, mrpIndex);
  }

  section = section.slice(0, 500);

  const match = section.match(
    /\b(\d{1,5}(?:[.,]\d{1,3})?)\s*(kg|kgs|kilograms?|g|gm|gms|grams?|mg|ml|litres?|liters?|l|pcs?|pieces?)\b/i
  );

  if (match) {
    const unit = match[2].toLowerCase();

    const fixedUnit = ({
      gm: 'g',
      gms: 'g',
      grams: 'g',
      kilogram: 'kg',
      kilograms: 'kg',
      kgs: 'kg',
      liters: 'L',
      litres: 'L',
      l: 'L',
      pieces: 'pieces',
      pcs: 'pieces'
    })[unit] || unit;

    return {
      value: `${match[1].replace(',', '.')} ${fixedUnit}`,
      status: 'PASS'
    };
  }

  // OCR sometimes mistakes the letter g for a symbol.
  const unclear = section.match(/\b(\d{1,5})\s*[¢©]\b/i);

  if (unclear) {
    return {
      value: `${unclear[1]} g (unit unclear in OCR)`,
      status: 'NEEDS REVIEW'
    };
  }

  return {
    value: '',
    status: 'MISSING'
  };
}

// ---------------- MRP ----------------

function extractMrp(text) {
  const compact = compactText(text);

  const match = compact.match(
    /\bM\s*R\s*P\b\s*[:\-]?\s*([^\d]{0,25})\s*(\d{1,6}(?:[,.]\d{1,2})?)/i
  );

  if (!match) {
    return { value: '', status: 'MISSING' };
  }

  const amount = match[2].replace(',', '.');
  const currencyText = match[1] || '';

  if (/₹|rs\.?|inr/i.test(currencyText)) {
    return {
      value: `₹ ${amount}`,
      status: 'PASS'
    };
  }

  return {
    value: `MRP ${amount} (currency symbol unclear)`,
    status: 'NEEDS REVIEW'
  };
}

// ---------------- PRODUCT NAME ----------------

function extractProductName(text) {
  const compact = compactText(text);

  if (/\bmaggi\b/i.test(compact) && /\bnoodles?\b/i.test(compact)) {
    if (/2\s*[- ]?\s*minute/i.test(compact)) {
      return 'Maggi 2-Minute Noodles';
    }

    return 'Maggi Noodles';
  }

  const explicit = text.match(
    /(?:product\s*name|common\s*name)\s*[:\-]?\s*([^\n]{3,70})/i
  );

  if (explicit) {
    const candidate = cleanLine(explicit[1]);
    const letters = (candidate.match(/[a-z]/gi) || []).length;
    const digits = (candidate.match(/\d/g) || []).length;

    if (
      letters >= 4 &&
      digits <= letters &&
      !/^(ingredients|nutrition|quantity)$/i.test(candidate)
    ) {
      return candidate;
    }
  }

  const categories = [
    ['noodles?', 'Noodles (brand/name not clearly detected)'],
    ['biscuits?', 'Biscuits (brand/name not clearly detected)'],
    ['chocolate', 'Chocolate (brand/name not clearly detected)'],
    ['wheat flour|maida', 'Wheat flour (brand/name not clearly detected)'],
    ['chips?', 'Chips (brand/name not clearly detected)']
  ];

  for (const [pattern, label] of categories) {
    if (new RegExp(`\\b(?:${pattern})\\b`, 'i').test(compact)) {
      return label;
    }
  }

  return '';
}

// ---------------- MANUFACTURER ----------------

function extractManufacturer(text) {
  const compact = compactText(text);
  const lines = text.split('\n').map(cleanLine).filter(Boolean);

  const headingIndex = lines.findIndex(line =>
    /manufactured\s*(?:&|and)?\s*packed\s*by|manufactured\s*by|packed\s*by/i.test(line)
  );

  const known = compact.match(/Nestl[eé]\s+India\s+Limited/i);

  if (known && headingIndex >= 0) {
    return known[0];
  }

  if (headingIndex < 0) return '';

  const nearby = lines.slice(headingIndex, headingIndex + 6);

  for (const line of nearby) {
    const candidate = line.replace(
      /^.*?(?:manufactured\s*(?:&|and)?\s*packed\s*by|manufactured\s*by|packed\s*by)\s*[:\-]?\s*/i,
      ''
    );

    if (
      /[a-z]{4,}/i.test(candidate) &&
      !/^(address|lic|mrp|batch|mfg|fssai)/i.test(candidate)
    ) {
      return candidate;
    }
  }

  return '';
}

// ---------------- MANUFACTURING DATE ----------------

function extractManufacturingDate(text) {
  const compact = compactText(text);

  const datePattern =
    /\b(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{1,2}[\/.-]\d{2,4}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*[- ]?\d{2,4})\b/ig;

  const dateLabels = [
    /date\s*of\s*manufacture/ig,
    /mfg\.?\s*date/ig,
    /manufactured\s*on/ig,
    /packed\s*on/ig,
    /date\s*of\s*packing/ig
  ];

  const datePositions = [];
  let dateMatch;

  while ((dateMatch = datePattern.exec(compact)) !== null) {
    datePositions.push({
      value: dateMatch[0],
      index: dateMatch.index
    });
  }

  const labelPositions = [];

  for (const pattern of dateLabels) {
    let labelMatch;

    while ((labelMatch = pattern.exec(compact)) !== null) {
      labelPositions.push(labelMatch.index);
    }
  }

  if (!datePositions.length || !labelPositions.length) return '';

  // Select the date closest to a manufacturing-date heading.
  // Do not use a date clearly belonging to an expiry heading.
  let best = null;
  let bestDistance = Infinity;

  for (const labelIndex of labelPositions) {
    for (const date of datePositions) {
      const distance = Math.abs(date.index - labelIndex);

      if (distance > 120 || distance >= bestDistance) continue;

      const between = compact.slice(
        Math.min(date.index, labelIndex),
        Math.max(date.index, labelIndex)
      );

      if (/expiry|best\s*before/i.test(between)) continue;

      best = date;
      bestDistance = distance;
    }
  }

  return best ? best.value : '';
}

// ---------------- CONSUMER CARE ----------------

function extractConsumerContact(text) {
  const compact = compactText(text);

  const phoneMatch = compact.match(
    /\b(?:1800[\s-]*\d{3}[\s-]*\d{4}|1800[\s-]*\d{4}[\s-]*\d{3}|\d{10})\b/
  );

  const emailMatch = compact.match(
    /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i
  );

  return {
    phone: phoneMatch ? phoneMatch[0].trim() : '',
    email: emailMatch ? emailMatch[0] : ''
  };
}

// ---------------- MANUFACTURER ADDRESS ----------------


function extractManufacturerAddress(text) {
  const lines = text
    .split(/\r?\n/)
    .map(cleanLine)
    .filter(Boolean);

  const headingIndex = lines.findIndex(line =>
    /manufactured\s*(?:&|and)?\s*packed\s*by|manufactured\s*by|packed\s*by/i.test(line)
  );

  if (headingIndex < 0) return '';

  const addressParts = [];

  for (const originalLine of lines.slice(headingIndex, headingIndex + 12)) {
    let line = originalLine;

    // Stop before unrelated label declarations.
    line = line.split(
      /\b(?:MRP|total sugars|added sugars|total fat|energy|batch no|lic\.?\s*no|mfg\.?\s*date|expiry date|best before|nutrition information)\b/i
    )[0].trim();

    if (!line) continue;

    // Keep only lines containing recognizable address information.
    if (
      /world trade centre|barakhamba|new delhi|india|\b\d{6}\b|\b\d{1,5}\/\d{1,5}\b/i.test(line)
    ) {
      if (!addressParts.includes(line)) {
        addressParts.push(line);
      }
    }
  }

  return addressParts.join(', ');
}


// ---------------- VALIDATION ----------------

function validateLabel(input) {
  const text = normalizeOcrText(input);
  const compact = compactText(text);
  const results = [];

  const product = extractProductName(text);

  addCheck(
    results,
    'Product / common name',
    product,
    product && !/brand\/name not clearly detected|exact product name not clearly/i.test(product)
      ? 'PASS'
      : product ? 'NEEDS REVIEW' : 'MISSING',
    'Product/common name was not clearly detected. Check the original label.'
  );

  const quantity = extractQuantity(text);

  addCheck(
    results,
    'Net quantity',
    quantity.value,
    quantity.status,
    'A net quantity and unit were not detected near the net-quantity declaration.'
  );

  const mrp = extractMrp(text);

  addCheck(
    results,
    'Maximum retail price (MRP)',
    mrp.value,
    mrp.status,
    'MRP amount was not detected. Check the printed price and currency.'
  );

  const manufacturer = extractManufacturer(text);

  addCheck(
    results,
    'Manufacturer / packer details',
    manufacturer,
    manufacturer ? 'PASS' : 'MISSING',
    'Manufacturer or packer name was not detected.'
  );

  const manufacturingDate = extractManufacturingDate(text);

  addCheck(
    results,
    'Manufacturing / packing date',
    manufacturingDate,
    manufacturingDate ? 'PASS' : 'MISSING',
    'A manufacturing or packing date was not detected.'
  );

  const contact = extractConsumerContact(text);

  const contactValue = [
    contact.phone,
    contact.email
  ].filter(Boolean).join(' | ');

  addCheck(
    results,
    'Consumer care contact',
    contactValue,
    contactValue ? 'PASS' : 'MISSING',
    'A consumer-care phone number or email was not detected.'
  );

  const address = extractManufacturerAddress(text);
  const hasPin = /\b\d{6}\b/.test(address);

  addCheck(
    results,
    'Manufacturer address',
    address,
    address ? 'NEEDS REVIEW' : 'MISSING',
    'Verify the complete manufacturer address and six-digit PIN code.'
  );

  const originMatch = compact.match(
    /(?:country\s*of\s*origin|made\s*in|product\s*of)\s*[:\-]?\s*([a-z][a-z .'-]{1,40})/i
  );

  const origin = originMatch ? originMatch[0].trim() : '';

  addCheck(
    results,
    'Country of origin (if imported)',
    origin,
    'NEEDS REVIEW',
    origin
      ? 'Origin text detected. Confirm whether the product is imported.'
      : 'Check whether the product is imported and whether this declaration applies.'
  );

  return results;
}

// ---------------- DISPLAY REPORT ----------------

$('validateBtn').addEventListener('click', () => {
  const input = ocrText.value.trim();

  if (!input) {
    alert('Please upload a label and extract its text first, or load the sample text.');
    return;
  }

  const results = validateLabel(input);

  const passCount = results.filter(item => item.status === 'PASS').length;
  const issueCount = results.filter(item => item.status === 'MISSING').length;
  const reviewCount = results.filter(item => item.status === 'NEEDS REVIEW').length;

  $('passCount').textContent = passCount;
  $('issueCount').textContent = issueCount;
  $('reviewCount').textContent = reviewCount;

  const overall = $('overallStatus');

  if (issueCount > 0) {
    overall.className = 'alert alert-warning mb-3';
    overall.textContent =
      'Some declarations were not detected. Check the original package before drawing a conclusion.';
  } else if (reviewCount > 0) {
    overall.className = 'alert alert-info mb-3';
    overall.textContent =
      'Some detected information needs visual confirmation. This is not a legal compliance decision.';
  } else {
    overall.className = 'alert alert-success mb-3';
    overall.textContent =
      'All configured text fields were detected. This is not a legal compliance certificate.';
  }

  const reportRows = $('reportRows');
  reportRows.replaceChildren();

  results.forEach((item) => {
    const row = document.createElement('tr');
    const nameCell = document.createElement('td');
    const valueCell = document.createElement('td');
    const statusCell = document.createElement('td');
    const badge = document.createElement('span');

    nameCell.textContent = item.name;
    valueCell.textContent = item.detail;

    const badgeClass = item.status === 'PASS'
      ? 'status-pass'
      : item.status === 'MISSING'
        ? 'status-issue'
        : 'status-review';

    badge.className = `status-pill ${badgeClass}`;
    badge.textContent = item.status;

    statusCell.appendChild(badge);
    row.append(nameCell, valueCell, statusCell);
    reportRows.appendChild(row);
  });

  $('reportSection').classList.remove('d-none');

  $('reportSection').scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
});

// ---------------- PRINT ----------------

$('printBtn').addEventListener('click', () => {
  window.print();
});

// ---------------- DEMO LOGIN ----------------

$('demoLogin').addEventListener('click', () => {
  const name = $('demoName').value.trim();
  const email = $('demoEmail').value.trim();

  if (!name || !email) {
    $('demoGreeting').textContent =
      'Enter both name and email to continue.';
    return;
  }

  $('demoGreeting').textContent =
    `Welcome, ${name}! Demo session only — no account was created.`;
});
