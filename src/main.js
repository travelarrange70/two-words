// src/main.js
// Simple demo logic for TwoWords game (no server required)
// Embedded sample data; you can replace it with your own JSON file.

const fallbackData = [
  {
    pair: 'get cash',
    activities: ['Collect money', 'Trade'],
    items: ['Gold coin', 'Wallet'],
    locations: ['Bank', 'ATM'],
    videos: ['https://example.com/video1'],
    events: ['Cash giveaway']
  },
  {
    pair: 'play golf',
    activities: ['Swing', 'Putts'],
    items: ['Golf club', 'Ball'],
    locations: ['Golf course'],
    videos: [],
    events: []
  }
];

function loadData() {
  // Directly return the static data – no network request.
  return Promise.resolve(fallbackData);
}

function displayResults(entry) {
  const resultsDiv = document.getElementById('results');
  resultsDiv.innerHTML = '';
  const title = document.createElement('h2');
  title.textContent = `Matches for "${entry.pair}"`;
  resultsDiv.appendChild(title);

  const sections = [
    {label: 'Activities', items: entry.activities},
    {label: 'Items', items: entry.items},
    {label: 'Locations', items: entry.locations},
    {label: 'Videos', items: entry.videos},
    {label: 'Events', items: entry.events}
  ];
  sections.forEach(sec => {
    const secEl = document.createElement('div');
    const h = document.createElement('h3');
    h.textContent = sec.label;
    secEl.appendChild(h);
    if (sec.items && sec.items.length) {
      const ul = document.createElement('ul');
      sec.items.forEach(it => {
        const li = document.createElement('li');
        li.textContent = it;
        ul.appendChild(li);
      });
      secEl.appendChild(ul);
    } else {
      secEl.textContent = 'None';
    }
    resultsDiv.appendChild(secEl);
  });
}

async function init() {
  const data = await loadData();
  const startBtn = document.getElementById('startBtn');
  const input = document.getElementById('pairInput');
  startBtn.addEventListener('click', () => {
    const userPair = input.value.trim().toLowerCase();
    if (!userPair) { alert('Enter a two‑word pair'); return; }
    const entry = data.find(e => e.pair.toLowerCase() === userPair);
    if (entry) { displayResults(entry); }
    else { document.getElementById('results').textContent = `No data for "${userPair}"`; }
  });
}

init();