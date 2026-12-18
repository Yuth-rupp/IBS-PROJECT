import { NotebookDocument } from '../types';

export const PRELOADED_NOTEBOOKS: NotebookDocument[] = [
  {
    id: 'nb-python-quickstart',
    filename: 'Python Quickstart Demo.ipynb',
    title: 'Python Quickstart Demo',
    description:
      'Lightweight interactive notebook covering strings, Khmer UTF-8, slicing, list comprehensions, and a live output diff example.',
    isPreloaded: true,
    isHeavy: false,
    updatedAt: 1734400000000,
    cells: [
      {
        id: 'qs-md-1',
        cellType: 'markdown',
        source: `# Python 3.14 Quickstart Notebook

Welcome to **PyPath Notebooks** — run real Python cells directly on iPhone, iPad, or desktop!

> ភាសាខ្មែរ៖ សៀវភៅកត់ត្រា Python អន្តរកម្មនេះដំណើរការក្នុង Browser ផ្ទាល់ដោយមិនបាច់ដំឡើងកម្មវិធីទេ។

<details>
<summary>What you will practice in this notebook</summary>

- Variables, f-strings, and UTF-8 Khmer text
- String & list slicing plus list comprehensions
- Detecting stale saved outputs vs. fresh Python 3.14 execution

</details>`,
        executionCount: null,
      },
      {
        id: 'qs-code-1',
        cellType: 'code',
        source: `# Cell 1: Strings, Khmer Unicode & f-strings
platform = "PyPath"
greeting_kh = "សួស្តីអ្នកសិក្សា!"
version = 3.14

print(f"{greeting_kh} Running {platform} on Python {version}")
f"{platform.upper()} :: len(greeting_kh) = {len(greeting_kh)}"`,
        executionCount: 1,
        savedOutput: {
          text: `សួស្តីអ្នកសិក្សា! Running PyPath on Python 3.14\nOut: 'PYPATH :: len(greeting_kh) = 16'`,
          images: [],
          tables: [],
        },
      },
      {
        id: 'qs-md-2',
        cellType: 'markdown',
        source: `## Slicing & List Comprehensions

Notice how the cell below has an **intentionally stale saved output** from an earlier edit (` + '`[4, 16]`' + `) — when Python 3.14 runs it, PyPath highlights the difference automatically.`,
        executionCount: null,
      },
      {
        id: 'qs-code-2',
        cellType: 'code',
        source: `# Cell 2: Even squares comprehension (try changing the range!)
nums = list(range(1, 9))
even_squares = [n ** 2 for n in nums if n % 2 == 0]
print("Numbers:", nums)
print("Even squares:", even_squares)
sum(even_squares)`,
        executionCount: 2,
        savedOutput: {
          text: `Numbers: [1, 2, 3, 4]\nEven squares: [4, 16]\nOut: 20`,
          images: [],
          tables: [],
        },
      },
      {
        id: 'qs-md-3',
        cellType: 'markdown',
        source: `## Functions & \`enumerate()\`

Functions keep your code clean and testable across cells.`,
        executionCount: null,
      },
      {
        id: 'qs-code-3',
        cellType: 'code',
        source: `# Cell 3: Formatting a leaderboard with enumerate()
def tier(points: int) -> str:
    if points >= 90:
        return "Gold"
    elif points >= 75:
        return "Silver"
    return "Bronze"

scores = [("Sovann", 94), ("Malis", 82), ("Rithy", 68)]
for rank, (name, pts) in enumerate(scores, start=1):
    print(f"#{rank} {name:<8} -> {pts} pts ({tier(pts)})")`,
        executionCount: 3,
        savedOutput: {
          text: `#1 Sovann   -> 94 pts (Gold)\n#2 Malis    -> 82 pts (Silver)\n#3 Rithy    -> 68 pts (Bronze)`,
          images: [],
          tables: [],
        },
      },
    ],
  },
  {
    id: 'nb-data-science-demo',
    filename: 'Data Science & Matplotlib Demo.ipynb',
    title: 'Data Science & Matplotlib Demo',
    description:
      'Loads bundled sample_sales.csv with Pandas, renders crisp 150-DPI Matplotlib charts, and fits a scikit-learn Linear Regression model.',
    isPreloaded: true,
    isHeavy: true,
    updatedAt: 1734390000000,
    cells: [
      {
        id: 'ds-md-1',
        cellType: 'markdown',
        source: `# Data Science & Matplotlib Demo

This notebook runs **Pandas**, **NumPy**, **Matplotlib**, and **scikit-learn** directly inside Python 3.14 WebAssembly using the bundled \`sample_sales.csv\` file mounted at \`/\`.

> Tip: Tap **Files** in the toolbar to upload your own \`.csv\` or \`.xlsx\` datasets and analyze them here.`,
        executionCount: null,
      },
      {
        id: 'ds-code-1',
        cellType: 'code',
        source: `%matplotlib inline
import pandas as pd
import numpy as np

df = pd.read_csv("sample_sales.csv")
df["revenue"] = df["units_sold"] * df["unit_price"]
print(f"Loaded {len(df)} rows across {df['region'].nunique()} regions.")
df.head(6)`,
        executionCount: 1,
      },
      {
        id: 'ds-md-2',
        cellType: 'markdown',
        source: `## Regional Revenue & Orders Visualization

Matplotlib renders crisp **150-DPI PNG** figures with tap-to-expand Lightbox and 1-tap **Save PNG**.`,
        executionCount: null,
      },
      {
        id: 'ds-code-2',
        cellType: 'code',
        source: `import matplotlib.pyplot as plt

monthly = df.groupby("month", sort=False, as_index=False).agg(
    revenue=("revenue", "sum"),
    orders=("orders", "sum"),
)

fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(8.2, 3.6))

ax1.plot(monthly["month"], monthly["revenue"], marker="o", linewidth=2.4, color="#007AFF")
ax1.fill_between(monthly["month"], monthly["revenue"], alpha=0.14, color="#007AFF")
ax1.set_title("Monthly Revenue (USD)", fontweight="bold")
ax1.set_ylabel("USD")
ax1.grid(True, linestyle="--", alpha=0.35)

ax2.bar(monthly["month"], monthly["orders"], color="#34C759", width=0.55)
ax2.set_title("Monthly Order Volume", fontweight="bold")
ax2.set_ylabel("Orders")
ax2.grid(axis="y", linestyle="--", alpha=0.35)

plt.tight_layout()
plt.show()`,
        executionCount: 2,
      },
      {
        id: 'ds-md-3',
        cellType: 'markdown',
        source: `## Quick Linear Regression Forecast (\`scikit-learn\`)

Predict expected revenue from \`units_sold\` using \`LinearRegression\`.`,
        executionCount: null,
      },
      {
        id: 'ds-code-3',
        cellType: 'code',
        source: `from sklearn.linear_model import LinearRegression

X = df[["units_sold"]].values
y = df["revenue"].values

model = LinearRegression().fit(X, y)
r2 = model.score(X, y)
pred_200 = model.predict([[200]])[0]

print(f"Slope: \${model.coef_[0]:.2f} per unit | R² = {r2:.3f}")
print(f"Predicted revenue at 200 units sold: \${pred_200:,.2f}")

# Visualize regression fit
x_line = np.linspace(X.min(), X.max(), 50).reshape(-1, 1)
y_line = model.predict(x_line)

fig, ax = plt.subplots(figsize=(6.2, 3.6))
ax.scatter(X, y, color="#5856D6", alpha=0.85, label="Actual Sales")
ax.plot(x_line, y_line, color="#FF9500", linewidth=2.4, label=f"Linear Fit (R²={r2:.2f})")
ax.set_title("Units Sold vs. Revenue Regression", fontweight="bold")
ax.set_xlabel("Units Sold")
ax.set_ylabel("Revenue (USD)")
ax.legend()
ax.grid(True, linestyle="--", alpha=0.3)
plt.tight_layout()
plt.show()`,
        executionCount: 3,
      },
    ],
  },
];
