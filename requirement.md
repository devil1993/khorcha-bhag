# Khorcha-Bhag

This app is a personal finance management app. Will be developed as a react based PWA. There will be 2 main features. 

## Khorcha (The spend tracker)

First one is a spend tracker. This 2 main thing, create categories of expenses. And start tracking expenses as we spend. The data to be stored in browser storage (whichever seems fit) user do not need to log in as they can work on full offline mode. The users would have the option to export the data as csv/json files. There will be dashboards with charts of expenses in different perspective. 

### Future scope
The users will also have the option to go online with it. This would require users to log in using firebase auth. Then the whole data would be moved to a firebase storage for the user. 

## Khorcha-Bhag (Splitwise clone)
This would require a group of logged in user. Where a user can create a 'Bhag' and invite others via email. Users need to sign up and join the bhag. Now they can record payments among themselves and expenses incured by them (like in a trip). They can include or exclude users from a expense, they can split equally (default) or using percentage and share options. 

Initially there will be a offline mode where only the user who installed the PWA would use it and in this case everything will be stored in browser storage. For the online mode with actual co-users and live sharing would need authenticated usrs. 

There will be a export report section as well where users can export the expenses as json and csv. 



## Goal
Perform a deep analysis of the requirements. Do through analysis and take necesesarry decisions to make the most sense of the app. Develop the app with the initial use case to serve as a offline only PWA, with the architectural provisions to build the online mode. We need unit tested, clean and cool design, proper decesion records and integration tests that run on CI/CD pipeline. Desing some github actions workflows as well to build this and create package. I'll take decesions later on how I want to deploy it. Use "Samanway Ghatak" and "samanwayghatak@gmail.com" as the credentials for git commits. Keep everything as a local commit and do not push anything anywhere right away. Do not ask any questions and run the whole thing by yourself. Keep in mind modern and catchy UX with a cool landing page with required CTAs are important. If required, generate images that would help the purpose. Whenever you need to take a decision, please do it yourself and keep a record of the decisions taken (analysis, design, architectural and implementation) in MD files in a folder and record the options and rationales behind the decisions. 

The name of the app is a easter egg on bengali language. If you add some more bengali references add some bengali inspired fonts/vector images in the app that would be a good touch.

## Budgeting & dashboard enhancements (added later)

These build on the base Khorcha tracker and were added after the initial
offline-first build. Full rationale lives in the decision records
(`docs/decisions/`).

### Multi-month budget windows

Category cards can compare spend against the budget over a **1 / 3 / 6 / 12
month** window (selected at the top of the Categories page), not just the
current month. The budget for the window is the monthly budget for that many
months, so a single month running over or under washes out and you can see
whether spending settles near budget over the longer horizon. (ADR 0015)

### "Po - Switch" — per-month category budgets

A feature toggle in **Settings** (nicknamed *Po - Switch*). When on, each
category can carry a **different budget for each month** instead of one flat
monthly amount, and multi-month windows add up those individual per-month
budgets. Months left blank fall back to the flat monthly budget. When the switch
is off, budgeting behaves exactly as before. The per-month amounts are edited in
the category editor; the preference and the per-month budgets persist locally and
travel with a backup. (ADR 0015)

### Dashboard pie-chart category visibility

On the dashboard's "by category" donut, individual categories can be **hidden
from the chart** by tapping them in the legend — useful when a large bucket
(e.g. Investments) dominates and hides the day-to-day picture. The pie and its
percentages recompute over the visible categories. The choice is remembered
(persisted in settings) and only affects that chart, nothing else. (ADR 0016)

### Earnings ("Aye") & investments as separate flows

Khorcha is no longer spend-only. Each transaction has a **direction** (money out
or money in; amounts stay positive), and each category has a **kind**:

- **Spend** — normal consumption; counted in spend totals, the pie and budgets.
- **Earnings** — income such as salary; tracked separately, never counted
  as spend. (The Bengali easter-egg spelling *Aye* — আয় — is the counterpart to
  "Khorcha", reserved for brand-adjacent copy.)
- **Investment** — capital moved in and out (e.g. mutual funds). Contributions
  and liquidations live in one category and net to *capital deployed*; kept out
  of both spend and earnings. Liquidating an instrument is recorded as a
  money-in entry (never a negative expense), so churn doesn't inflate spend.

The ledger gains a direction toggle (with kind-aware labels like
Contribute/Liquidate) and a flow filter; the dashboard gains **Earned**, **Net**
(earned − spent) and **Invested** cards. All additive — existing data keeps its
meaning with no migration. (ADR 0017)