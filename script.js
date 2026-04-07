const expressionElement = document.querySelector("[data-expression]");
const valueElement = document.querySelector("[data-value]");
const displayElement = document.querySelector("[data-display]");
const buttons = document.querySelectorAll(".key");

const operators = new Set(["+", "-", "*", "/"]);

const state = {
  expression: "",
  history: "0",
  display: "0",
  error: false,
  justEvaluated: false,
};

function render() {
  expressionElement.textContent = state.history;
  valueElement.textContent = state.display;
  displayElement.classList.toggle("is-error", state.error);
}

function clearAll() {
  state.expression = "";
  state.history = "0";
  state.display = "0";
  state.error = false;
  state.justEvaluated = false;
  render();
}

function syncDisplayFromExpression() {
  state.history = state.expression ? beautifyExpression(state.expression) : "0";
  state.display = formatValueForDisplay(getPrimaryValue(state.expression));
  state.error = false;
  render();
}

function showError() {
  state.expression = "";
  state.history = "Invalid expression";
  state.display = "Error";
  state.error = true;
  state.justEvaluated = false;
  render();
}

function endsWithUnaryMinus(expression) {
  return (
    expression.length > 1 &&
    operators.has(expression.at(-2)) &&
    expression.at(-1) === "-"
  );
}

function getCurrentNumber(expression) {
  const match = expression.match(/(?:^|[+\-*/])(-?\d*\.?\d*)$/);
  return match ? match[1] : "";
}

function trimTrailingOperators(expression) {
  let trimmed = expression;

  while (trimmed && operators.has(trimmed.at(-1))) {
    trimmed = trimmed.slice(0, -1);
  }

  return trimmed;
}

function getPrimaryValue(expression) {
  if (!expression) {
    return "0";
  }

  const current = getCurrentNumber(expression);

  if (current) {
    return current;
  }

  const trimmed = trimTrailingOperators(expression);
  return trimmed ? getCurrentNumber(trimmed) || trimmed : "0";
}

function beautifyExpression(expression) {
  let formatted = "";

  for (let index = 0; index < expression.length; index += 1) {
    const character = expression[index];
    const isUnaryMinus =
      character === "-" &&
      (index === 0 || operators.has(expression[index - 1]));

    if (character === "*") {
      formatted += " × ";
    } else if (character === "/") {
      formatted += " ÷ ";
    } else if (operators.has(character) && !isUnaryMinus) {
      formatted += ` ${character} `;
    } else {
      formatted += character;
    }
  }

  return formatted.replace(/\s+/g, " ").trim();
}

function groupIntegerPart(value) {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function formatValueForDisplay(value) {
  if (!value || value === "Error") {
    return value || "0";
  }

  if (value === "-" || value.includes("e") || value.includes("E")) {
    return value;
  }

  const sign = value.startsWith("-") ? "-" : "";
  const numericPortion = sign ? value.slice(1) : value;
  const [integerPart = "0", decimalPart] = numericPortion.split(".");
  const groupedInteger = groupIntegerPart(integerPart || "0");

  if (decimalPart !== undefined) {
    return `${sign}${groupedInteger}.${decimalPart}`;
  }

  return `${sign}${groupedInteger}`;
}

function normalizeResult(value) {
  const rounded = Number.parseFloat(Number(value).toFixed(12));
  return Object.is(rounded, -0) ? "0" : rounded.toString();
}

function isValidNumberFragment(fragment) {
  return /^-?(?:\d+\.?\d*|\.\d+)$/.test(fragment);
}

function tokenize(expression) {
  const tokens = [];
  let currentNumber = "";

  for (let index = 0; index < expression.length; index += 1) {
    const character = expression[index];

    if (/\d/.test(character) || character === ".") {
      currentNumber += character;
      continue;
    }

    if (operators.has(character)) {
      const isUnaryMinus =
        character === "-" &&
        (index === 0 || operators.has(expression[index - 1]));

      if (isUnaryMinus) {
        currentNumber += character;
        continue;
      }

      if (!isValidNumberFragment(currentNumber)) {
        return null;
      }

      tokens.push(Number(currentNumber));
      tokens.push(character);
      currentNumber = "";
      continue;
    }

    return null;
  }

  if (!isValidNumberFragment(currentNumber)) {
    return null;
  }

  tokens.push(Number(currentNumber));
  return tokens;
}

function getPrecedence(operator) {
  return operator === "+" || operator === "-" ? 1 : 2;
}

function applyOperation(values, operator) {
  const right = values.pop();
  const left = values.pop();

  if (left === undefined || right === undefined) {
    return false;
  }

  switch (operator) {
    case "+":
      values.push(left + right);
      return true;
    case "-":
      values.push(left - right);
      return true;
    case "*":
      values.push(left * right);
      return true;
    case "/":
      if (right === 0) {
        return false;
      }

      values.push(left / right);
      return true;
    default:
      return false;
  }
}

function evaluateExpression(expression) {
  const tokens = tokenize(expression);

  if (!tokens) {
    return null;
  }

  const values = [];
  const pendingOperators = [];

  for (const token of tokens) {
    if (typeof token === "number") {
      values.push(token);
      continue;
    }

    while (
      pendingOperators.length &&
      getPrecedence(pendingOperators.at(-1)) >= getPrecedence(token)
    ) {
      if (!applyOperation(values, pendingOperators.pop())) {
        return null;
      }
    }

    pendingOperators.push(token);
  }

  while (pendingOperators.length) {
    if (!applyOperation(values, pendingOperators.pop())) {
      return null;
    }
  }

  return values.length === 1 ? values[0] : null;
}

function appendNumber(number) {
  if (state.error) {
    clearAll();
  }

  if (state.justEvaluated) {
    state.expression = "";
    state.history = "0";
    state.justEvaluated = false;
  }

  const current = getCurrentNumber(state.expression);

  if (current === "0") {
    state.expression = state.expression.slice(0, -1) + number;
  } else if (current === "-0") {
    state.expression = state.expression.slice(0, -1) + number;
  } else {
    state.expression += number;
  }

  syncDisplayFromExpression();
}

function appendDecimal() {
  if (state.error) {
    clearAll();
  }

  if (state.justEvaluated) {
    state.expression = "";
    state.history = "0";
    state.justEvaluated = false;
  }

  const current = getCurrentNumber(state.expression);

  if (current.includes(".")) {
    return;
  }

  if (!current) {
    state.expression += "0.";
  } else if (current === "-") {
    state.expression += "0.";
  } else {
    state.expression += ".";
  }

  syncDisplayFromExpression();
}

function appendOperator(operator) {
  if (state.error) {
    clearAll();
  }

  if (!state.expression) {
    if (operator === "-") {
      state.expression = "-";
      syncDisplayFromExpression();
    }

    return;
  }

  if (state.expression === "-") {
    return;
  }

  if (state.justEvaluated) {
    state.justEvaluated = false;
  }

  const lastCharacter = state.expression.at(-1);

  if (operators.has(lastCharacter)) {
    if (operator === "-" && !endsWithUnaryMinus(state.expression)) {
      state.expression += operator;
    } else if (endsWithUnaryMinus(state.expression)) {
      state.expression = state.expression.slice(0, -2) + operator;
    } else {
      state.expression = state.expression.slice(0, -1) + operator;
    }
  } else {
    state.expression += operator;
  }

  syncDisplayFromExpression();
}

function deleteLast() {
  if (state.error) {
    clearAll();
    return;
  }

  if (!state.expression) {
    return;
  }

  state.expression = state.expression.slice(0, -1);
  state.justEvaluated = false;
  syncDisplayFromExpression();
}

function calculate() {
  if (state.error) {
    clearAll();
    return;
  }

  if (
    !state.expression ||
    state.expression === "-" ||
    operators.has(state.expression.at(-1)) ||
    endsWithUnaryMinus(state.expression)
  ) {
    return;
  }

  const originalExpression = state.expression;
  const result = evaluateExpression(originalExpression);

  if (result === null || !Number.isFinite(result)) {
    showError();
    return;
  }

  const normalizedResult = normalizeResult(result);
  state.expression = normalizedResult;
  state.history = `${beautifyExpression(originalExpression)} =`;
  state.display = formatValueForDisplay(normalizedResult);
  state.error = false;
  state.justEvaluated = true;
  render();
}

function animateButtonPress(button) {
  if (!button) {
    return;
  }

  button.classList.add("is-pressed");
  window.setTimeout(() => button.classList.remove("is-pressed"), 140);
}

function handleButtonClick(button) {
  if (button.dataset.number) {
    appendNumber(button.dataset.number);
    animateButtonPress(button);
    return;
  }

  if (button.dataset.operator) {
    appendOperator(button.dataset.operator);
    animateButtonPress(button);
    return;
  }

  switch (button.dataset.action) {
    case "clear":
      clearAll();
      break;
    case "delete":
      deleteLast();
      break;
    case "decimal":
      appendDecimal();
      break;
    case "calculate":
      calculate();
      break;
    default:
      break;
  }

  animateButtonPress(button);
}

buttons.forEach((button) => {
  button.addEventListener("click", () => handleButtonClick(button));
});

document.addEventListener("keydown", (event) => {
  const { key } = event;

  if (/\d/.test(key)) {
    appendNumber(key);
    return;
  }

  if (key === ".") {
    appendDecimal();
    return;
  }

  if (operators.has(key)) {
    appendOperator(key);
    return;
  }

  if (key === "Enter" || key === "=") {
    event.preventDefault();
    calculate();
    return;
  }

  if (key === "Backspace") {
    event.preventDefault();
    deleteLast();
    return;
  }

  if (key === "Escape" || key.toLowerCase() === "c") {
    clearAll();
  }
});

clearAll();
