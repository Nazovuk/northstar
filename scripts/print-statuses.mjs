import fs from 'fs';
async function run() {
  const res = await fetch('http://localhost:3000/api/brief/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'hybrid', settings: { portfolioEnabled: true, portfolio: [{ticker: "AMD"}] } })
  });
  const data = await res.json();
  console.log(data.sourceStatuses);
}
run();
