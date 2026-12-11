
// Get the graph and drawing tools
const canvas = document.getElementById("graph");
const ctx = canvas.getContext("2d");

// Define graph bounds
let xMin, xMax, yMin, yMax;

// Store the mathematical expression
let expression;

// Define the graphing scale
let scale, offsetX, offsetY;

// Store the selected point
let selectedPoint = null;

// Convert mathematical coordinates to screen coordinates
function screenX(x) {
    return offsetX + (x - xMin) * scale;
}

function screenY(y) {
    return offsetY + (yMax - y) * scale;
}

// Draw a line between two coordinates
function drawLine(x1, y1, x2, y2, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(screenX(x1), screenY(y1));
    ctx.lineTo(screenX(x2), screenY(y2));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
}

// Check and interpret the equation
function parseEquation(equation) {

    // Allow common mathematical notation
    equation = equation
        .replace(/\bln\b/g, "log")
        .replace(/\barcsin\b/g, "asin")
        .replace(/\barccos\b/g, "acos")
        .replace(/\barctan\b/g, "atan")
        .replace(/\b[xy]{2,}\b/g, text => text.split("").join("*"))
        .replace(/\b([xy])\s*\(/g, "$1*(");

    const node = math.parse(equation);

    const allowedSymbols = [
        "x", "y", "e", "pi",
        "sin", "cos", "tan",
        "sec", "csc", "cot",
        "asin", "acos", "atan",
        "asec", "acsc", "acot",
        "sqrt", "abs", "exp",
        "log", "log10", "log2"
    ];

    // Reject unsupported expressions and variables
    node.traverse(function (part) {

        if (!["SymbolNode", "ConstantNode", "OperatorNode",
              "FunctionNode", "ParenthesisNode"].includes(part.type)) {
            throw new Error("Invalid expression");
        }

        if (part.isSymbolNode &&
            !allowedSymbols.includes(part.name)) {
            throw new Error("Invalid variable or function");
        }

        if (part.isOperatorNode &&
            !["+", "-", "*", "/", "^"].includes(part.op)) {
            throw new Error("Invalid operator");
        }

        if (part.isConstantNode &&
            typeof part.value !== "number") {
            throw new Error("Invalid constant");
        }
    });

    return node.compile();
}

// Calculate the slope at a coordinate
function calculateSlope(x, y) {
    try {
        const slope = expression.evaluate({ x: x, y: y });

        if (!Number.isFinite(slope)) {
            return NaN;
        }

        return slope;

    } catch {
        return NaN;
    }
}

// Draw the graph
function drawGraph() {

    // Clear the previous graph
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Keep both axes on the same scale
    scale = Math.min(
        (canvas.width - 60) / (xMax - xMin),
        (canvas.height - 60) / (yMax - yMin)
    );

    offsetX = (canvas.width - (xMax - xMin) * scale) / 2;
    offsetY = (canvas.height - (yMax - yMin) * scale) / 2;

    // Draw the grid and coordinate labels
    ctx.font = "12px Arial";

    const xStep = Math.max(1, Math.ceil((xMax - xMin) / 10));
    const yStep = Math.max(1, Math.ceil((yMax - yMin) / 10));

    for (let x = xMin; x <= xMax; x += xStep) {

        drawLine(x, yMin, x, yMax, "#dddddd");

        ctx.fillStyle = "black";
        ctx.textAlign = "center";
        ctx.fillText(x, screenX(x), screenY(yMin) + 18);
    }

    for (let y = yMin; y <= yMax; y += yStep) {

        drawLine(xMin, y, xMax, y, "#dddddd");

        ctx.fillStyle = "black";
        ctx.textAlign = "right";
        ctx.fillText(y, screenX(xMin) - 6, screenY(y) + 4);
    }

    // Keep drawings inside the graphing bounds
    ctx.save();
    ctx.beginPath();
    ctx.rect(
        screenX(xMin),
        screenY(yMax),
        (xMax - xMin) * scale,
        (yMax - yMin) * scale
    );
    ctx.clip();

    // Draw the axes
    if (yMin <= 0 && yMax >= 0) {
        drawLine(xMin, 0, xMax, 0, "black", 1.5);
    }

    if (xMin <= 0 && xMax >= 0) {
        drawLine(0, yMin, 0, yMax, "black", 1.5);
    }

    // Calculate slopes at each coordinate
    for (let X = xMin; X <= xMax; X++) {
        for (let Y = yMin; Y <= yMax; Y++) {

            const slope = calculateSlope(X, Y);

            // Skip undefined slopes
            if (!Number.isFinite(slope)) {
                continue;
            }

            // Use the Pythagorean theorem to keep segments the same length
            const dx = 0.35 / Math.hypot(1, slope);
            const dy = slope * dx;

            // Choose color based on slope
            let color;

            if (slope > 0) {
                color = "green";
            } else if (slope < 0) {
                color = "red";
            } else {
                color = "gray";
            }

            // Draw each line segment
            drawLine(
                X - dx, Y - dy,
                X + dx, Y + dy,
                color, 1.5
            );
        }
    }

    // Draw the selected point
    if (selectedPoint !== null) {

        ctx.beginPath();

        ctx.arc(
            screenX(selectedPoint.x),
            screenY(selectedPoint.y),
            4, 0, 2 * Math.PI
        );

        ctx.fillStyle = "blue";
        ctx.fill();
    }

    ctx.restore();
}

// Generate a new slope field
function generateField() {

    const error = document.getElementById("error");

    error.textContent = "";

    try {

        // Get the user's equation
        const equation = document.getElementById("equation").value;

        const newExpression = parseEquation(equation);

        // Get the user's graph bounds
        const bounds = ["xMin", "xMax", "yMin", "yMax"]
            .map(id => document.getElementById(id).value);

        if (bounds.some(value => value.trim() === "")) {
            throw new Error("Please enter all four bounds.");
        }

        const values = bounds.map(Number);

        if (!values.every(Number.isSafeInteger)) {
            throw new Error("Please enter integer bounds.");
        }

        const [a, b, c, d] = values;

        if (a >= b || c >= d) {
            throw new Error("Minimum bounds must be smaller than maximum bounds.");
        }

        // Prevent excessively large graphs
        if ((b - a + 1) * (d - c + 1) > 10000 ||
            values.some(value => Math.abs(value) > 1000000)) {
            throw new Error("Graphing bounds are too large.");
        }

        expression = newExpression;

        xMin = a;
        xMax = b;
        yMin = c;
        yMax = d;

        selectedPoint = null;

        document.getElementById("result").textContent =
            "Click anywhere on the graph to calculate the slope.";

        drawGraph();

    } catch (err) {
        error.textContent = err.message || "Invalid equation or bounds.";
    }
}

// Calculate the slope when the user clicks
canvas.addEventListener("click", function (event) {

    if (!expression) {
        return;
    }

    const rect = canvas.getBoundingClientRect();

    // Get the mouse position on the canvas
    const mouseX = (event.clientX - rect.left - canvas.clientLeft)
        * canvas.width / canvas.clientWidth;

    const mouseY = (event.clientY - rect.top - canvas.clientTop)
        * canvas.height / canvas.clientHeight;

    // Convert screen coordinates to mathematical coordinates
    const X = xMin + (mouseX - offsetX) / scale;
    const Y = yMax - (mouseY - offsetY) / scale;

    // Ignore clicks outside the graph
    if (X < xMin || X > xMax || Y < yMin || Y > yMax) {
        return;
    }

    selectedPoint = { x: X, y: Y };

    const slope = calculateSlope(X, Y);

    const result = document.getElementById("result");

    if (Number.isFinite(slope)) {
        result.textContent =
            `x = ${X.toFixed(2)}    y = ${Y.toFixed(2)}    Slope = ${slope.toFixed(2)}`;
    } else {
        result.textContent =
            `x = ${X.toFixed(2)}    y = ${Y.toFixed(2)}    Slope is undefined`;
    }

    drawGraph();
});

// Generate button
document.getElementById("generate").addEventListener(
    "click", generateField
);

// Reset button
document.getElementById("reset").addEventListener("click", function () {

    document.getElementById("xMin").value = -15;
    document.getElementById("xMax").value = 15;
    document.getElementById("yMin").value = -15;
    document.getElementById("yMax").value = 15;

    generateField();
});

// Generate the initial slope field
generateField();