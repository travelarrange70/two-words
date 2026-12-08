const express = require('express');
const http = require('http');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let gameState = {
  players: {},
  pois: [
    { id: '1', title: 'City Plaza Landmark', category: 'Landmark', latitude: 37.7758, longitude: -122.4182 },
    { id: '2', title: 'Coffee Shop Hub', category: 'Cafe', latitude: 37.7735, longitude: -122.4210 },
    { id: '3', title: 'Central Station', category: 'Transit', latitude: 37.7770, longitude: -122.4160 },
    { id: '4', title: 'Ferry Building Clocktower', category: 'Landmark', latitude: 37.7955, longitude: -122.3937 },
    { id: '5', title: 'Golden Gate Lookout', category: 'Scenic', latitude: 37.8199, longitude: -122.4783 }
  ]
};

app.get('/api/status', (req, res) => {
  res.json({
    status: 'online',
    app: 'TwoWords Master Server',
    activePlayers: Object.keys(gameState.players).length,
    pois: gameState.pois.length,
    uptime: process.uptime()
  });
});

app.get('/api/pois', (req, res) => {
  res.json(gameState.pois);
});

app.post('/api/player/position', (req, res) => {
  const { id, latitude, longitude, heading, mode } = req.body;
  if (id) {
    gameState.players[id] = { latitude, longitude, heading, mode, updated: Date.now() };
  }
  res.json({ success: true, count: Object.keys(gameState.players).length });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'twowords_suite.html'));
});

server.listen(PORT, () => {
  console.log(`\n>>> TwoWords Master Backend running at http://localhost:${PORT}`);
  console.log(`>>> Web Suite Dashboard live at http://localhost:${PORT}/twowords_suite.html\n`);
});
