# Project rules
- Subscription cash renewals pay one displayed due period using existing offline invoice and subscription persistence, preserving unpaid arrears and recording the payment method.
- Subscription reminder sharing uses the same editable message and payment link for Email and WhatsApp; WhatsApp sharing opens the user's app rather than sending automatically.
- Sidebar navigation and dashboard module shortcuts share one grouped catalog, filtered by existing sector and feature permissions, to prevent duplicated or missing destinations.
- Dashboard financial metrics normalize currencies and distinguish collected invoice revenue from unpaid totals; module summaries reuse offline hooks and cache remote-only counts per user without inventing offline totals.- Navigation visibility combines sector rules with the user's chosen usage modes (profiles.usage_modes, cached per user); null modes show everything so legacy accounts are unaffected.
- Public rental listings are read only through a SECURITY DEFINER RPC so landlord IDs and private property fields stay hidden; applications get owner/applicant set by triggers.
- pawaPay collection preflight and network display share the active-configuration parser; verify each leg's operation and currency and block collection when permissions cannot be verified to avoid stranded funds.
