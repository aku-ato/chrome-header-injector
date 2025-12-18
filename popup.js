document.addEventListener('DOMContentLoaded', () => {
  const headersList = document.getElementById('headersList');
  const addHeaderBtn = document.getElementById('addHeader');
  const saveBtn = document.getElementById('saveBtn');
  const exportBtn = document.getElementById('exportBtn');
  const importBtn = document.getElementById('importBtn');
  const importFile = document.getElementById('importFile');
  const globalToggle = document.getElementById('globalToggle');
  const status = document.getElementById('status');

  let headers = [];

  // Carica gli header salvati
  loadHeaders();

  function loadHeaders() {
    chrome.storage.local.get(['headers', 'enabled'], (result) => {
      headers = result.headers || [];
      globalToggle.checked = result.enabled !== false;
      renderHeaders();
    });
  }

  function renderHeaders() {
    if (headers.length === 0) {
      headersList.innerHTML = `
        <div class="empty-state">
          <p>Nessun header configurato</p>
          <p style="font-size: 12px;">Clicca "Aggiungi Header" per iniziare</p>
        </div>
      `;
      return;
    }

    headersList.innerHTML = headers.map((header, index) => `
      <div class="header-item ${header.enabled ? '' : 'disabled'}" data-index="${index}">
        <div class="header-row">
          <input type="text"
                 class="header-name"
                 placeholder="Nome header (es. Authorization)"
                 value="${escapeHtml(header.name)}"
                 data-index="${index}">
          <div class="header-controls">
            <label class="mini-toggle">
              <input type="checkbox"
                     class="header-toggle"
                     ${header.enabled ? 'checked' : ''}
                     data-index="${index}">
              <span class="slider"></span>
            </label>
            <button class="btn-icon btn-delete" data-index="${index}" title="Elimina">🗑️</button>
          </div>
        </div>
        <div class="header-row" style="margin-top: 8px;">
          <input type="text"
                 class="header-value"
                 placeholder="Valore header"
                 value="${escapeHtml(header.value)}"
                 data-index="${index}">
        </div>
        <div class="header-row" style="margin-top: 8px;">
          <input type="text"
                 class="header-domains"
                 placeholder="Domini (es. api.example.com, app.example.com) - vuoto = tutti"
                 value="${escapeHtml((header.domains || []).join(', '))}"
                 data-index="${index}">
        </div>
      </div>
    `).join('');

    // Event listeners per i campi
    document.querySelectorAll('.header-name').forEach(input => {
      input.addEventListener('input', (e) => {
        const index = parseInt(e.target.dataset.index);
        headers[index].name = e.target.value;
      });
    });

    document.querySelectorAll('.header-value').forEach(input => {
      input.addEventListener('input', (e) => {
        const index = parseInt(e.target.dataset.index);
        headers[index].value = e.target.value;
      });
    });

    document.querySelectorAll('.header-domains').forEach(input => {
      input.addEventListener('input', (e) => {
        const index = parseInt(e.target.dataset.index);
        headers[index].domains = e.target.value
          .split(',')
          .map(d => d.trim())
          .filter(d => d !== '');
      });
    });

    document.querySelectorAll('.header-toggle').forEach(toggle => {
      toggle.addEventListener('change', (e) => {
        const index = parseInt(e.target.dataset.index);
        headers[index].enabled = e.target.checked;
        e.target.closest('.header-item').classList.toggle('disabled', !e.target.checked);
      });
    });

    document.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const index = parseInt(e.target.dataset.index);
        headers.splice(index, 1);
        renderHeaders();
      });
    });
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
  }

  function showStatus(message, type) {
    status.textContent = message;
    status.className = `status ${type}`;
    setTimeout(() => {
      status.className = 'status';
    }, 3000);
  }

  // Aggiungi nuovo header
  addHeaderBtn.addEventListener('click', () => {
    headers.push({
      name: '',
      value: '',
      domains: [],
      enabled: true
    });
    renderHeaders();
    
    // Focus sul nuovo campo
    setTimeout(() => {
      const inputs = document.querySelectorAll('.header-name');
      if (inputs.length > 0) {
        inputs[inputs.length - 1].focus();
      }
    }, 50);
  });

  // Salva gli header
  saveBtn.addEventListener('click', async () => {
    const enabled = globalToggle.checked;
    
    // Valida gli header
    const validHeaders = headers.filter(h => h.name.trim() !== '');
    
    // Salva nello storage
    chrome.storage.local.set({ headers: validHeaders, enabled }, () => {
      // Invia messaggio al background script
      chrome.runtime.sendMessage({
        action: 'updateRules',
        headers: validHeaders,
        enabled: enabled
      }, (response) => {
        if (response && response.success) {
          showStatus('✓ Header salvati con successo!', 'success');
          headers = validHeaders;
          renderHeaders();
        } else {
          showStatus('✗ Errore nel salvataggio', 'error');
        }
      });
    });
  });

  // Esporta configurazione
  exportBtn.addEventListener('click', () => {
    const config = {
      headers: headers,
      enabled: globalToggle.checked,
      exportedAt: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = 'header-injector-config.json';
    a.click();
    
    URL.revokeObjectURL(url);
    showStatus('✓ Configurazione esportata', 'success');
  });

  // Importa configurazione
  importBtn.addEventListener('click', () => {
    importFile.click();
  });

  importFile.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const config = JSON.parse(event.target.result);
        if (config.headers && Array.isArray(config.headers)) {
          headers = config.headers;
          globalToggle.checked = config.enabled !== false;
          renderHeaders();
          showStatus('✓ Configurazione importata', 'success');
        } else {
          showStatus('✗ File non valido', 'error');
        }
      } catch (err) {
        showStatus('✗ Errore nel parsing del file', 'error');
      }
    };
    reader.readAsText(file);
    importFile.value = '';
  });

  // Toggle globale
  globalToggle.addEventListener('change', () => {
    // Il salvataggio effettivo avviene con il pulsante Salva
  });
});
