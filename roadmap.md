# Current work
- [x] Build Arabic storefront, category browsing, empty catalog and cart.
- [x] Build account and password recovery screens without authentication.
- [x] Build disconnected admin dashboard and typed Flow boundary.
- [x] Check desktop/mobile navigation, forms and empty states.

- [x] Activate email/password accounts, customer profiles and approval, staff roles, protected /admin and audit log.
- [x] Save pharmacy settings (names, contact, hours, delivery, banner) for managers and show them on the storefront.

## Disconnected by initial scope
- Server-confirmed ordering is not built yet.
- Flow Store API v1 adapter is built and gated to approved customers, but fails closed until the owner adds the secret FLOW_STORE_API_SECRET; no live 200 tested yet.
- Visitor catalog stays empty until Flow offers a price-free endpoint; product detail pages, stock and ordering are not built.
- Persistent catalog, category and order changes, real exports and WhatsApp checkout remain disabled.
- Real pharmacy logo has not been supplied; address, contact numbers and hours are blank until a manager enters them in إعدادات المتجر.
