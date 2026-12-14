# Decision Records

This folder is the durable memory of *why* Khorcha-Bhag is built the way it is.
Each record captures the context, the options weighed, the decision taken, and
its consequences — so future contributors (and future us) don't re-litigate
settled questions or accidentally undo a deliberate choice.

We follow a lightweight [ADR](https://adr.github.io/) format. Records are
immutable once accepted; to change direction, add a new record that supersedes
the old one.

| #    | Title                                            | Status   |
| ---- | ------------------------------------------------ | -------- |
| 0001 | Requirements analysis & product scope            | Accepted |
| 0002 | Repository abstraction as the storage seam       | Accepted |
| 0003 | IndexedDB (via Dexie) for offline storage        | Accepted |
| 0004 | Money as integer minor units                     | Accepted |
| 0005 | Largest-remainder method for splitting           | Accepted |
| 0006 | Architectural provision for online (Firebase)    | Accepted |
| 0007 | Frontend technology stack                        | Accepted |
| 0008 | Testing strategy (unit + integration + CI)       | Accepted |
| 0009 | PWA & offline strategy                            | Accepted |
| 0010 | Design language: Bengali-inspired "Alpona"       | Accepted |
| 0011 | Per-category monthly budget progress indicator   | Accepted |
| 0012 | Internationalization (i18n) with resource files  | Accepted |
| 0013 | App versioning & the About dialog                 | Accepted |
| 0014 | Continuous deployment to GitHub Pages             | Accepted |
| 0015 | Multi-month budget windows & "Po - Switch"        | Accepted |
| 0016 | Persisted dashboard pie-chart category visibility | Accepted |
| 0017 | Income ("Aye") & investments as non-spend flows   | Accepted |
| 0018 | Dashboard honours hidden categories; Left over    | Accepted |
| 0019 | Tax and Transfer category kinds                   | Accepted |
| 0020 | Dashboard headline numbers & budget progress      | Accepted |
| 0021 | Paycheck entry                                    | Accepted |
| 0022 | Dashboard month picker & comparison               | Accepted |
| 0023 | Optional opening balance and savings              | Accepted |
| 0024 | Storage hardening: persistence & backup reminders | Accepted |
| 0025 | PR previews on GitHub Pages                       | Accepted |
| 0026 | Ask: on-device AI for questions about your money  | Accepted |

## Categories of decisions recorded

- **Analysis** — what we are building and the scope boundaries (0001, 0011, 0012, 0015, 0017, 0019).
- **Architecture** — the major structural seams (0002, 0003, 0006, 0007, 0009, 0012, 0024, 0026).
- **Design** — domain modelling & algorithms (0004, 0005, 0017, 0019), visual language (0010),
  and feature surfacing (0011, 0015, 0016, 0017, 0018, 0020, 0021, 0022, 0023).
- **Implementation / process** — how we validate quality (0008), how we
  version & release (0013), and how we deploy (0014, 0025).
