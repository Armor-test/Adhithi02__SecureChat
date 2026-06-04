const fs = require('fs');
const path = require('path');

const API_URL = 'http://localhost:5000/api';

async function getToken(id) {
    try {
        const regRes = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: `load_${id}_${Date.now()}`, email: `load_${id}_${Date.now()}@test.com`, password: 'Password123' })
        });
        const regData = await regRes.json();
        if (regData.token) return regData.token;
        return null;
    } catch (e) {
        return null;
    }
}

async function runLoadTest() {
    console.log("Starting REST API Load Test...");
    const token = await getToken("A");
    if (!token) {
        console.error("Failed to authenticate user for test. Is backend running on port 5000?");
        return;
    }

    const concurrentRequests = 50;
    const iterations = 10;
    const results = [];
    
    console.log(`Sending ${concurrentRequests * iterations} requests...`);
    
    for (let i = 0; i < iterations; i++) {
        const promises = [];
        for (let j = 0; j < concurrentRequests; j++) {
            const start = performance.now();
            promises.push(
                fetch(`${API_URL}/threats/stats`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                }).then(res => {
                    const elapsed = performance.now() - start;
                    return elapsed;
                })
            );
        }
        
        const times = await Promise.all(promises);
        results.push(...times);
    }

    const avg = results.reduce((a,b) => a+b, 0) / results.length;
    const max = Math.max(...results);
    const min = Math.min(...results);

    const csvLines = [
        "Metric,Value_ms",
        `REST_Avg_Response,${avg.toFixed(2)}`,
        `REST_Max_Response,${max.toFixed(2)}`,
        `REST_Min_Response,${min.toFixed(2)}`,
        `Total_Requests,${results.length}`
    ];

    const resultsDir = path.join(__dirname, 'results');
    if (!fs.existsSync(resultsDir)) fs.mkdirSync(resultsDir, { recursive: true });
    fs.writeFileSync(path.join(resultsDir, 'load_results.csv'), csvLines.join('\n'));
    console.log("Results saved to evaluation/results/load_results.csv");
}

runLoadTest();
