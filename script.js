const STORAGE_KEY = "expenses_tracker_data_v1";
const BUDGET_KEY = "expenses_tracker_budget_v1";

let expenses = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
let monthlyBudget = parseFloat(localStorage.getItem(BUDGET_KEY) || "25000");

// DOM references
const form = document.getElementById("expenseForm");
const dateInput = document.getElementById("date");
const categoryInput = document.getElementById("category");
const descInput = document.getElementById("description");
const paymentInput = document.getElementById("paymentMode");
const amountInput = document.getElementById("amount");
const budgetInput = document.getElementById("monthlyBudget");
const filterMonth = document.getElementById("filterMonth");
const filterCategory = document.getElementById("filterCategory");
const exportCsvBtn = document.getElementById("exportCsv");

const totalSpentEl = document.getElementById("totalSpent");
const txCountEl = document.getElementById("txCount");
const topCategoryEl = document.getElementById("topCategory");
const budgetRemainingEl = document.getElementById("budgetRemaining");
const budgetProgressEl = document.getElementById("budgetProgress");
const categoryBreakdownEl = document.getElementById("categoryBreakdown");
const transactionBodyEl = document.getElementById("transactionBody");
const emptyStateEl = document.getElementById("emptyState");

// Set default date & budget
dateInput.value = new Date().toISOString().split("T")[0];
budgetInput.value = monthlyBudget;

function formatINR(num) {
  return "₹" + Number(num).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
}

function getFilteredExpenses() {
  const monthVal = filterMonth.value;
  const catVal = filterCategory.value;

  return expenses
    .filter((e) => {
      const matchesMonth = !monthVal || e.date.startsWith(monthVal);
      const matchesCat = catVal === "All" || e.category === catVal;
      return matchesMonth && matchesCat;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

function render() {
  const filtered = getFilteredExpenses();
  const total = filtered.reduce((sum, e) => sum + e.amount, 0);

  // Category aggregation
  const catTotals = {};
  for (const e of filtered) {
    catTotals[e.category] = (catTotals[e.category] || 0) + e.amount;
  }
  const sortedCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);

  // Update summary cards
  totalSpentEl.textContent = formatINR(total);
  txCountEl.textContent = filtered.length;
  topCategoryEl.textContent = sortedCats.length ? sortedCats[0][0] : "—";

  const remaining = monthlyBudget - total;
  budgetRemainingEl.textContent = formatINR(remaining);
  budgetRemainingEl.style.color = remaining >= 0 ? "var(--text)" : "var(--danger)";

  const usedPct = monthlyBudget > 0 ? Math.min((total / monthlyBudget) * 100, 100) : 0;
  budgetProgressEl.style.width = `${usedPct}%`;
  budgetProgressEl.style.background =
    total > monthlyBudget ? "var(--danger)" : usedPct > 80 ? "#f59e0b" : "var(--primary)";

  // Render category breakdown bars
  if (sortedCats.length === 0) {
    categoryBreakdownEl.innerHTML = '<div class="empty">No data for current filters.</div>';
  } else {
    categoryBreakdownEl.innerHTML = sortedCats
      .map(([cat, amt]) => {
        const pct = total > 0 ? ((amt / total) * 100).toFixed(1) : 0;
        return `
          <div>
            <div class="cat-row-top">
              <span><strong>${cat}</strong></span>
              <span>${formatINR(amt)} (${pct}%)</span>
            </div>
            <div class="cat-bar-bg">
              <div class="cat-bar-fill" style="width: ${pct}%;"></div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  // Render transactions table
  if (filtered.length === 0) {
    transactionBodyEl.innerHTML = "";
    emptyStateEl.style.display = "block";
  } else {
    emptyStateEl.style.display = "none";
    transactionBodyEl.innerHTML = filtered
      .map(
        (e) => `
        <tr>
          <td>${e.date}</td>
          <td><span class="badge">${e.category}</span></td>
          <td>${e.description.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</td>
          <td>${e.paymentMode}</td>
          <td class="amount">${formatINR(e.amount)}</td>
          <td style="text-align:right;">
            <button class="btn btn-danger" onclick="deleteExpense('${e.id}')">Delete</button>
          </td>
        </tr>
      `
      )
      .join("");
  }
}

function deleteExpense(id) {
  expenses = expenses.filter((e) => e.id !== id);
  saveData();
  render();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const amount = parseFloat(amountInput.value);
  if (isNaN(amount) || amount <= 0) return;

  const newExpense = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    date: dateInput.value,
    category: categoryInput.value,
    description: descInput.value.trim() || categoryInput.value,
    paymentMode: paymentInput.value,
    amount: Math.round(amount * 100) / 100,
  };

  expenses.push(newExpense);
  saveData();
  descInput.value = "";
  amountInput.value = "";
  render();
});

budgetInput.addEventListener("input", () => {
  const val = parseFloat(budgetInput.value);
  monthlyBudget = isNaN(val) || val < 0 ? 0 : val;
  localStorage.setItem(BUDGET_KEY, monthlyBudget.toString());
  render();
});

filterMonth.addEventListener("change", render);
filterCategory.addEventListener("change", render);

exportCsvBtn.addEventListener("click", () => {
  const filtered = getFilteredExpenses();
  if (!filtered.length) return;

  const headers = ["Date", "Category", "Description", "Payment Mode", "Amount"];
  const rows = filtered.map((e) => [
    e.date,
    `"${e.category}"`,
    `"${e.description.replace(/"/g, '""')}"`,
    `"${e.paymentMode}"`,
    e.amount.toFixed(2),
  ]);
  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `expenses_${filterMonth.value || "all"}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

render();