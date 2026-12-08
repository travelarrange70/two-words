const http = require('http');
const fs = require('fs');

console.log('Testing static index.html serving from server on port 3000...');
http.get('http://localhost:3000/index.html', res => {
  console.log('Status code:', res.statusCode);
  let d = '';
  res.on('data', c => d += c);
  res.on('end', () => {
    console.log('Received HTML bytes:', d.length);
    console.log('Contains ar-weather-strip:', d.includes('ar-weather-strip'));
    console.log('Contains Cyber Masquerade:', d.includes('Cyber Masquerade'));
    console.log('Contains getAtmosphericParameters:', d.includes('getAtmosphericParameters'));
  });
}).on('error', err => {
  console.log('Local server response error:', err.message);
});
