(function () {
    const hero = document.getElementById("hero");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    const segmentWidth = 7;
    

    canvas.setAttribute("aria-hidden", "true");
    canvas.style.position = "absolute";
    canvas.style.inset = "0";
    canvas.style.zIndex = "6";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.pointerEvents = "none";
    hero.appendChild(canvas);

    let flakes = [];
    let snowDepth = [];
    let animationFrame = null;
    let previousTime = null;
    let width = 0;
    let height = 0;
    let pixelRatio = 1;

    function makeFlake(staggerAboveTop) {
        const size = 0.8 + Math.random() * 2.8;
        return {
            x: Math.random() * width,
            y: staggerAboveTop ? -Math.random() * Math.min(height, 180) - size * 3 : -size * 3,
            size: size,
            speed: 24 + Math.random() * 52,
            drift: -11 + Math.random() * 22,
            phase: Math.random() * Math.PI * 2,
            rotation: Math.random() * Math.PI,
            spin: -0.45 + Math.random() * 0.9,
            opacity: 0.35 + Math.random() * 0.6,
            isCrystal: size > 1.7 && Math.random() < 0.38
        };
    }

    function resizeCanvas() {
        const bounds = hero.getBoundingClientRect();
        const oldWidth = width;
        const oldSnowDepth = snowDepth;

        width = bounds.width;
        height = bounds.height;
        pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);

        canvas.width = Math.round(width * pixelRatio);
        canvas.height = Math.round(height * pixelRatio);
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

        if (flakes.length && oldWidth > 0) {
            const scale = width / oldWidth;
            flakes.forEach(function (flake) {
                flake.x *= scale;
            });
        }

        const segmentCount = Math.max(1, Math.ceil(width / segmentWidth));
        snowDepth = Array.from({ length: segmentCount + 1 }, function (_, index) {
            if (!oldSnowDepth.length) return 0;
            const oldIndex = Math.round(index / segmentCount * (oldSnowDepth.length - 1));
            return oldSnowDepth[oldIndex] || 0;
        });
    }

    function addSnow(x, size) {
        const center = Math.max(0, Math.min(snowDepth.length - 1, Math.floor(x / segmentWidth)));
        const amount = 0.25 + size * 0.18;
        const spread = [0.12, 0.32, 1, 0.32, 0.12];
        const depthLimit = height;

        spread.forEach(function (weight, offset) {
            const index = center + offset - 2;
            if (index >= 0 && index < snowDepth.length) {
                snowDepth[index] = Math.min(depthLimit, snowDepth[index] + amount * weight);
            }
        });
    }

    function settleSnow() {
        const maxSlope = 1.8;
        const movePerFrame = 0.3;

        for (let index = 1; index < snowDepth.length; index += 1) {
            const difference = snowDepth[index] - snowDepth[index - 1];
            if (difference > maxSlope) {
                const transfer = Math.min(movePerFrame, (difference - maxSlope) / 2);
                snowDepth[index] -= transfer;
                snowDepth[index - 1] += transfer;
            }
        }

        for (let index = snowDepth.length - 2; index >= 0; index -= 1) {
            const difference = snowDepth[index] - snowDepth[index + 1];
            if (difference > maxSlope) {
                const transfer = Math.min(movePerFrame, (difference - maxSlope) / 2);
                snowDepth[index] -= transfer;
                snowDepth[index + 1] += transfer;
            }
        }
    }

    function drawSnowbank() {
        if (!snowDepth.length || !snowDepth.some(function (depth) { return depth > 0; })) return;

        context.beginPath();
        context.moveTo(0, height);
        snowDepth.forEach(function (depth, index) {
            context.lineTo(Math.min(index * segmentWidth, width), height - depth);
        });
        context.lineTo(width, height);
        context.closePath();
        context.fillStyle = "rgba(255, 255, 255, 0.88)";
        context.fill();

        context.beginPath();
        snowDepth.forEach(function (depth, index) {
            const x = Math.min(index * segmentWidth, width);
            const y = height - depth;
            if (index === 0) context.moveTo(x, y);
            else context.lineTo(x, y);
        });
        context.strokeStyle = "rgba(255, 255, 255, 0.72)";
        context.lineWidth = 1.5;
        context.stroke();
    }

    function drawCrystal(flake) {
        context.save();
        context.translate(flake.x, flake.y);
        context.rotate(flake.rotation);
        context.beginPath();

        for (let arm = 0; arm < 6; arm += 1) {
            const angle = arm * Math.PI / 3;
            const endX = Math.cos(angle) * flake.size * 1.8;
            const endY = Math.sin(angle) * flake.size * 1.8;
            context.moveTo(0, 0);
            context.lineTo(endX, endY);

            const forkLength = flake.size * 0.62;
            const forkAngle = 0.68;
            context.moveTo(endX * 0.58, endY * 0.58);
            context.lineTo(
                endX * 0.58 - Math.cos(angle - forkAngle) * forkLength,
                endY * 0.58 - Math.sin(angle - forkAngle) * forkLength
            );
            context.moveTo(endX * 0.58, endY * 0.58);
            context.lineTo(
                endX * 0.58 - Math.cos(angle + forkAngle) * forkLength,
                endY * 0.58 - Math.sin(angle + forkAngle) * forkLength
            );
        }

        context.stroke();
        context.restore();
    }

    function drawFlake(flake) {
        context.globalAlpha = flake.opacity;
        context.fillStyle = "#fff";
        context.strokeStyle = "#fff";
        context.lineWidth = Math.max(0.55, flake.size * 0.28);
        context.lineCap = "round";

        if (flake.isCrystal) {
            drawCrystal(flake);
        } else {
            context.beginPath();
            context.arc(flake.x, flake.y, flake.size, 0, Math.PI * 2);
            context.fill();
        }
    }

    function animate(currentTime) {
        if (animationFrame === null) return;

        const elapsedSeconds = previousTime === null
            ? 0
            : Math.min((currentTime - previousTime) / 1000, 0.05);
        previousTime = currentTime;
        context.clearRect(0, 0, width, height);

        flakes.forEach(function (flake) {
            flake.phase += elapsedSeconds * 0.7;
            flake.y += flake.speed * elapsedSeconds;
            flake.x += (flake.drift + Math.sin(flake.phase) * 9) * elapsedSeconds;
            flake.rotation += flake.spin * elapsedSeconds;

            const segment = Math.max(0, Math.min(snowDepth.length - 1, Math.floor(flake.x / segmentWidth)));
            const snowSurface = height - (snowDepth[segment] || 0);
            if (flake.y + flake.size >= snowSurface) {
                addSnow(flake.x, flake.size);
                Object.assign(flake, makeFlake(false));
            }

            if (flake.x < -12) flake.x = width + 12;
            if (flake.x > width + 12) flake.x = -12;
            drawFlake(flake);
        });

        context.globalAlpha = 1; settleSnow();
        drawSnowbank();
        animationFrame = requestAnimationFrame(animate);
    }

    function start() {
        if (animationFrame !== null) return;

        resizeCanvas();
        const count = Math.max(55, Math.min(150, Math.round(width * height / 11500)));
        flakes = Array.from({ length: count }, function () {
            return makeFlake(true);
        });
        previousTime = null;
        animationFrame = requestAnimationFrame(animate);
    }

    function stop() {
        if (animationFrame !== null) {
            cancelAnimationFrame(animationFrame);
            animationFrame = null;
        }

        previousTime = null;
        context.clearRect(0, 0, width, height);
        flakes = [];
        snowDepth = [];
    }

    window.addEventListener("resize", resizeCanvas);
    window.MartinSnow = { start: start, stop: stop };
})();
