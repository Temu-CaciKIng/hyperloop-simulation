function updateSim() {
    const distanceKm = parseFloat(document.getElementById("distance").value);
    const speedKmh = parseFloat(document.getElementById("speed").value);
    const accelMps2 = parseFloat(document.getElementById("accel").value);
    const pressurePa = parseFloat(document.getElementById("pressure").value);

    document.getElementById("distVal").innerText = distanceKm;
    document.getElementById("speedVal").innerText = speedKmh;
    document.getElementById("accelVal").innerText = accelMps2;
    document.getElementById("pressureVal").innerText = pressurePa;

    const distanceM = distanceKm * 1000;
    const G = 9.81;

    // --- KANTROWITZ & PRESSURE PHYSICS ---
    let actualSpeedKmh = speedKmh;
    let isKantrowitzChoked = false;
    let isAtmospheric = false;

    // 1. Kantrowitz Limit (Air choking): If pressure > 1000 Pa, max speed is 800 km/h.
    if (pressurePa > 1000 && actualSpeedKmh > 800) {
        actualSpeedKmh = 800; 
        isKantrowitzChoked = true;
    }
    
    // 2. Atmospheric Drag: If pressure is basically 1 atm (> 50,000 Pa), it's too heavy to run.
    if (pressurePa > 50000) {
        isAtmospheric = true;
        actualSpeedKmh = 100; // It can barely crawl
    }

    const speedMps = actualSpeedKmh / 3.6;

    const timeToAccel = speedMps / accelMps2;
    const distToAccel = 0.5 * accelMps2 * Math.pow(timeToAccel, 2);

    let totalTimeSeconds = 0;
    let peakG = accelMps2 / G;
    
    let isTriangular = false;
    if (distToAccel * 2 >= distanceM) {
        isTriangular = true;
        const peakSpeedMps = Math.sqrt(accelMps2 * distanceM);
        totalTimeSeconds = 2 * (peakSpeedMps / accelMps2);
    } else {
        const cruiseDistance = distanceM - (distToAccel * 2);
        const cruiseTime = cruiseDistance / speedMps;
        totalTimeSeconds = (timeToAccel * 2) + cruiseTime;
    }

    // Energy Math
    const rho = pressurePa / (287.05 * 293.15); 
    const dragForce = 0.5 * rho * Math.pow(speedMps, 2) * 0.2 * 4.5; 
    const powerKw = (dragForce * speedMps) / 1000;
    const totalEnergyKwh = (powerKw * totalTimeSeconds) / 3600;
    
    document.getElementById("energyResult").innerText = totalEnergyKwh.toFixed(1);
    document.getElementById("timeResult").innerText = (totalTimeSeconds / 60).toFixed(2);
    document.getElementById("gResult").innerText = peakG.toFixed(2);

    // Update Warnings
    const warningEl = document.getElementById("warning");
    if (isAtmospheric) {
        warningEl.innerText = "⚠️ FATAL: Tube is at 1 atm! The air is too thick. Pod is limited to 100 km/h and drag is massive.";
        warningEl.className = "error";
    } else if (isKantrowitzChoked) {
        warningEl.innerText = "⚠️ FATAL: Kantrowitz Limit! The pod is choking on air and is physically capped at 800 km/h.";
        warningEl.className = "error";
    } else if (peakG > 0.10) {
        warningEl.innerText = "⚠️ WARNING: G-Force exceeds human comfort limit (0.10 G)!";
        warningEl.className = "error";
    } else {
        warningEl.innerText = "✅ Comfort limits satisfied.";
        warningEl.className = "success";
    }

    // --- REAL-TIME PHYSICS ANIMATION ---
    const pod = document.getElementById("pod");
    const trackWidth = document.querySelector(".track").offsetWidth - 80; 
    
    if (window.animFrame) cancelAnimationFrame(window.animFrame);

    let startTime = null;
    const timeScale = 300; 

    function animate(time) {
        if (!startTime) startTime = time;
        let realElapsedSeconds = (time - startTime) / 1000; 
        
        let currentSimTime = realElapsedSeconds * timeScale;
        if (currentSimTime > totalTimeSeconds) currentSimTime = totalTimeSeconds;

        let currentSpeedMps = 0;
        let currentDistM = 0;

        if (isTriangular) {
            const halfTime = totalTimeSeconds / 2;
            if (currentSimTime < halfTime) {
                currentSpeedMps = accelMps2 * currentSimTime;
                currentDistM = 0.5 * accelMps2 * Math.pow(currentSimTime, 2);
            } else {
                const brakeTime = currentSimTime - halfTime;
                const peakSpeed = accelMps2 * halfTime;
                currentSpeedMps = peakSpeed - (accelMps2 * brakeTime);
                const accelDist = 0.5 * accelMps2 * Math.pow(halfTime, 2);
                currentDistM = accelDist + (peakSpeed * brakeTime) - (0.5 * accelMps2 * Math.pow(brakeTime, 2));
            }
        } else {
            if (currentSimTime < timeToAccel) {
                currentSpeedMps = accelMps2 * currentSimTime;
                currentDistM = 0.5 * accelMps2 * Math.pow(currentSimTime, 2);
            } else if (currentSimTime < totalTimeSeconds - timeToAccel) {
                // CRUISE PHASE
                currentSpeedMps = speedMps;
                currentDistM = distToAccel + (speedMps * (currentSimTime - timeToAccel));
            } else {
                const brakeTime = currentSimTime - (totalTimeSeconds - timeToAccel);
                currentSpeedMps = speedMps - (accelMps2 * brakeTime);
                const cruiseDist = distanceM - (distToAccel * 2);
                currentDistM = distToAccel + cruiseDist + (speedMps * brakeTime) - (0.5 * accelMps2 * Math.pow(brakeTime, 2));
            }
        }

        if (currentSpeedMps < 0) currentSpeedMps = 0;
        if (currentDistM > distanceM) currentDistM = distanceM;

        let progress = currentDistM / distanceM;
        pod.style.left = (progress * trackWidth) + "px";
        
        // Telemetry
        document.getElementById("liveSpeed").innerText = (currentSpeedMps * 3.6).toFixed(0);
        document.getElementById("liveDist").innerText = ((distanceM - currentDistM) / 1000).toFixed(1);
        document.getElementById("liveTime").innerText = (currentSimTime / 60).toFixed(2);

        if (currentSimTime < totalTimeSeconds) {
            window.animFrame = requestAnimationFrame(animate);
        }
    }

    window.animFrame = requestAnimationFrame(animate);
}

updateSim();