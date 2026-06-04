const fs = require('fs');
const path = require('path');

const API_URL = 'http://localhost:5000/api';
const attacks = ['mitm', 'replay', 'tamper', 'bruteforce', 'unknown-device', 'session-hijack'];

async function getToken() {
    try {
        const regRes = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'evaluser_' + Date.now(), email: 'eval_' + Date.now() + '@test.com', password: 'Password123' })
        });
        const regData = await regRes.json();
        if (regData.token) return regData.token;
        
        console.error("Registration failed, trying login");
        return null;
    } catch (e) {
        console.error("Failed to get token:", e.message);
        return null;
    }
}

async function runAttackTests() {
    console.log("Starting Attack Simulation Test...");
    const token = await getToken();
    if (!token) {
        console.error("Could not obtain auth token. Make sure the backend is running on port 5000.");
        return;
    }

    const results = [];
    
    for (const attack of attacks) {
        const start = performance.now();
        const res = await fetch(`${API_URL}/simulate/${attack}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        });
        const elapsed = performance.now() - start;
        const data = await res.json();
        
        const detected = res.ok && data.success;
        const blocked = data.threat ? data.threat.blocked : false;
        
        results.push({
            attack,
            detectionRate: detected ? '100%' : '0%',
            blocked: blocked ? 'Yes' : 'No',
            avgDetectionTime_ms: elapsed.toFixed(2)
        });
    }

    const csvLines = [
        "Attack,Detection_Rate,Blocked,Avg_Detection_Time_ms",
        ...results.map(r => `${r.attack},${r.detectionRate},${r.blocked},${r.avgDetectionTime_ms}`)
    ];

    const resultsDir = path.join(__dirname, 'results');
    if (!fs.existsSync(resultsDir)) fs.mkdirSync(resultsDir, { recursive: true });
    fs.writeFileSync(path.join(resultsDir, 'attack_results.csv'), csvLines.join('\n'));
    console.log("Results saved to evaluation/results/attack_results.csv");
}

runAttackTests();
