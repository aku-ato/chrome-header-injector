// Background service worker per Header Injector

const RULE_ID_START = 1;

// Inizializza l'estensione
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(['headers', 'enabled'], (result) => {
    if (result.headers === undefined) {
      chrome.storage.local.set({ headers: [], enabled: true });
    }
  });
});

// Ascolta i messaggi dal popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'updateRules') {
    updateRules(message.headers, message.enabled).then(() => {
      sendResponse({ success: true });
    }).catch((error) => {
      console.error('Errore aggiornamento regole:', error);
      sendResponse({ success: false, error: error.message });
    });
    return true; // Indica che la risposta sarà asincrona
  }
});

// Aggiorna le regole di declarativeNetRequest
async function updateRules(headers, enabled) {
  // Ottieni le regole esistenti per rimuoverle
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existingRules.map(rule => rule.id);

  // Se disabilitato o nessun header, rimuovi solo le regole esistenti
  if (!enabled || !headers || headers.length === 0) {
    if (removeRuleIds.length > 0) {
      await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds });
    }
    return;
  }

  // Filtra solo gli header attivi
  const activeHeaders = headers.filter(h => h.enabled && h.name && h.value);

  if (activeHeaders.length === 0) {
    if (removeRuleIds.length > 0) {
      await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds });
    }
    return;
  }

  // Raggruppa gli header per configurazione domini
  const headerGroups = groupHeadersByDomains(activeHeaders);

  // Crea una regola per ogni gruppo di domini
  const addRules = [];
  let ruleId = RULE_ID_START;

  for (const [domainKey, groupHeaders] of headerGroups) {
    const requestHeaders = groupHeaders.map(h => ({
      header: h.name,
      operation: 'set',
      value: h.value
    }));

    const condition = {
      resourceTypes: [
        'main_frame',
        'sub_frame',
        'stylesheet',
        'script',
        'image',
        'font',
        'object',
        'xmlhttprequest',
        'ping',
        'csp_report',
        'media',
        'websocket',
        'webtransport',
        'webbundle',
        'other'
      ]
    };

    // Se ci sono domini specificati, usa requestDomains; altrimenti applica a tutti
    if (domainKey !== '') {
      condition.requestDomains = domainKey.split(',');
    } else {
      condition.urlFilter = '*';
    }

    addRules.push({
      id: ruleId++,
      priority: 1,
      action: {
        type: 'modifyHeaders',
        requestHeaders: requestHeaders
      },
      condition: condition
    });
  }

  // Rimuovi e aggiungi in un'unica operazione atomica
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules
  });

  console.log('Regole aggiornate:', addRules);
}

// Raggruppa header con la stessa configurazione di domini
function groupHeadersByDomains(headers) {
  const groups = new Map();

  for (const header of headers) {
    // Normalizza i domini: ordina e unisci
    const domains = (header.domains || [])
      .map(d => d.trim().toLowerCase())
      .filter(d => d !== '')
      .sort();
    const key = domains.join(',');

    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(header);
  }

  return groups;
}

// Carica le regole all'avvio
chrome.storage.local.get(['headers', 'enabled'], (result) => {
  if (result.headers && result.headers.length > 0) {
    updateRules(result.headers, result.enabled !== false);
  }
});
