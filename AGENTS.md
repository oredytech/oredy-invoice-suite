# Project rules
- Subscription cash renewals pay one displayed due period using existing offline invoice and subscription persistence, preserving unpaid arrears and recording the payment method.
- Subscription reminder sharing uses the same editable message and payment link for Email and WhatsApp; WhatsApp sharing opens the user's app rather than sending automatically.
- Sidebar navigation and dashboard module shortcuts share one grouped catalog, filtered by existing sector and feature permissions, to prevent duplicated or missing destinations.
- Dashboard financial metrics normalize currencies and distinguish collected invoice revenue from unpaid totals; module summaries reuse offline hooks and cache remote-only counts per user without inventing offline totals.