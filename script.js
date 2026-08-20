(function () {
  // --- Éléments du DOM ---
  const form = document.getElementById('qrForm');
  const urlInput = document.getElementById('urlInput');
  const errorMessage = document.getElementById('errorMessage');
  const resultSection = document.getElementById('result');
  const qrCanvas = document.getElementById('qrCanvas');
  const urlDisplay = document.getElementById('urlDisplay');
  const downloadPngBtn = document.getElementById('downloadPngBtn');
  const downloadSvgBtn = document.getElementById('downloadSvgBtn');
  const copyBtn = document.getElementById('copyBtn');
  const resetBtn = document.getElementById('resetBtn');

  // --- État ---
  let currentUrl = '';
  let currentSvgString = '';

  // --- Fonctions utilitaires ---
  function normalizeUrl(value) {
    let url = value.trim();
    if (!url) return '';
    if (!/^https?:\/\//i.test(url)) {
      url = 'https://' + url;
    }
    return url;
  }

  function validateUrl(url) {
    try {
      const parsed = new URL(url);
      const isHttpProtocol = parsed.protocol === 'http:' || parsed.protocol === 'https:';
      const hasValidHost =
        parsed.hostname.includes('.') ||
        parsed.hostname === 'localhost' ||
        /^\d+\.\d+\.\d+\.\d+$/.test(parsed.hostname);
      return isHttpProtocol && hasValidHost;
    } catch {
      return false;
    }
  }

  function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
  }

  function clearError() {
    errorMessage.textContent = '';
    errorMessage.style.display = 'none';
  }

  function getFileName(extension) {
    try {
      const domain = new URL(currentUrl)
        .hostname.replace(/[^a-zA-Z0-9]/g, '-')
        .replace(/-+/g, '-');
      return `qr-${domain || 'code'}.${extension}`;
    } catch {
      return `qr-code.${extension}`;
    }
  }

  // --- Génération du QR code ---
  function generateQRCode(url) {
    clearError();

    if (typeof qrcode === 'undefined') {
      showError("La bibliothèque QR n'a pas pu être chargée. Vérifiez votre connexion.");
      return;
    }

    try {
      const qr = qrcode(0, 'M'); // type 0 = détection automatique
      qr.addData(url);
      qr.make();

      currentUrl = url;
      renderQRCode(qr, url);
      displayResult();
    } catch (error) {
      showError('Impossible de générer le QR code avec cette URL.');
      console.error(error);
    }
  }

  function renderQRCode(qr, url) {
    const moduleCount = qr.getModuleCount();
    const quietZone = 4; // marges blanches en modules
    const cellSize = Math.floor(1024 / (moduleCount + quietZone * 2));
    const totalSize = (moduleCount + quietZone * 2) * cellSize;

    // Canvas PNG haute résolution
    qrCanvas.width = totalSize;
    qrCanvas.height = totalSize;
    const ctx = qrCanvas.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, totalSize, totalSize);

    ctx.fillStyle = '#000000';
    const offset = quietZone * cellSize;

    for (let row = 0; row < moduleCount; row++) {
      for (let col = 0; col < moduleCount; col++) {
        if (qr.isDark(row, col)) {
          ctx.fillRect(
            offset + col * cellSize,
            offset + row * cellSize,
            cellSize,
            cellSize
          );
        }
      }
    }

    // Accessibilité : description du QR code
    qrCanvas.setAttribute('aria-label', `QR code généré pour l'URL ${url}`);

    // Génère la version SVG vectorielle pour téléchargement
    currentSvgString = generateSvgString(qr);

    // Affiche l'URL utilisée
    urlDisplay.textContent = url;
  }

  function generateSvgString(qr) {
    const moduleCount = qr.getModuleCount();
    const quietZone = 4;
    const cellSize = 10;
    const totalSize = (moduleCount + quietZone * 2) * cellSize;
    const offset = quietZone * cellSize;

    let rects = '';
    for (let row = 0; row < moduleCount; row++) {
      for (let col = 0; col < moduleCount; col++) {
        if (qr.isDark(row, col)) {
          rects += `<rect x="${offset + col * cellSize}" y="${offset + row * cellSize}" width="${cellSize}" height="${cellSize}" fill="#000000"/>`;
        }
      }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalSize} ${totalSize}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#FFFFFF"/>${rects}</svg>`;
  }

  function displayResult() {
    resultSection.hidden = false;
    // Relance l'animation d'apparition
    resultSection.classList.remove('show');
    void resultSection.offsetWidth; // force le reflow
    resultSection.classList.add('show');
  }

  // --- Téléchargements ---
  function downloadPNG() {
    if (!qrCanvas.width) return;
    const link = document.createElement('a');
    link.download = getFileName('png');
    link.href = qrCanvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function downloadSVG() {
    if (!currentSvgString) return;
    const blob = new Blob([currentSvgString], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = getFileName('svg');
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  // --- Copie d'URL ---
  function copyUrl() {
    if (!currentUrl) return;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(currentUrl)
        .then(() => showCopiedFeedback())
        .catch(() => fallbackCopy());
    } else {
      fallbackCopy();
    }
  }

  function fallbackCopy() {
    const textarea = document.createElement('textarea');
    textarea.value = currentUrl;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();

    try {
      document.execCommand('copy');
      showCopiedFeedback();
    } catch {
      showError("Impossible de copier l'URL.");
    } finally {
      textarea.remove();
    }
  }

  function showCopiedFeedback() {
    const originalText = copyBtn.textContent;
    copyBtn.textContent = 'URL copiée ✓';
    copyBtn.disabled = true;

    setTimeout(() => {
      copyBtn.textContent = originalText;
      copyBtn.disabled = false;
    }, 2000);
  }

  // --- Réinitialisation ---
  function resetGenerator() {
    currentUrl = '';
    currentSvgString = '';
    qrCanvas.width = 0;
    qrCanvas.height = 0;
    qrCanvas.removeAttribute('aria-label');
    urlInput.value = '';
    urlDisplay.textContent = '';
    resultSection.hidden = true;
    resultSection.classList.remove('show');
    clearError();
    urlInput.focus();
  }

  // --- Écouteurs d'événements ---
  form.addEventListener('submit', function (event) {
    event.preventDefault();

    const rawUrl = urlInput.value;
    clearError();

    if (!rawUrl.trim()) {
      showError('⚠️ Veuillez entrer une URL.');
      return;
    }

    const normalized = normalizeUrl(rawUrl);

    if (!validateUrl(normalized)) {
      showError('⚠️ Veuillez entrer une URL valide.');
      return;
    }

    generateQRCode(normalized);
  });

  urlInput.addEventListener('input', function () {
    clearError();
  });

  downloadPngBtn.addEventListener('click', downloadPNG);
  downloadSvgBtn.addEventListener('click', downloadSVG);
  copyBtn.addEventListener('click', copyUrl);
  resetBtn.addEventListener('click', resetGenerator);
})();