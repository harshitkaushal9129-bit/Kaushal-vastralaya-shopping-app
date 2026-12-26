# Kaushal Vastralaya — Premium Store Upgrade

This package upgrades the supplied storefront while preserving its existing Firebase Realtime Database catalogue, Google sign-in flow, owner-only admin page, order records and ERP-fed product catalogue.

## Included in this build

### Customer storefront
- Existing premium black/gold styling and responsive layout.
- Live catalogue, search, sorting, favourites and stock-aware add-to-bag.
- Dynamic category and price filters.
- Recently viewed list (locally stored on the device).
- Compare up to three products side-by-side.
- Coupon-code calculation when coupon definitions are configured in Firebase metadata.
- Existing UPI QR/manual verification and Cash on Delivery selection.
- Existing order placement and customer order history.
- Installable PWA shell and offline shell caching.

### Admin
- Existing owner-email gated admin access.
- Live product catalogue and publish/unpublish controls.
- Existing order and payment status management.
- Added total order-value and pending-payment indicators.
- Added CSV export for current order records.

## Configure coupons

Add coupon definitions under `storefront/meta/coupons` in Firebase Realtime Database. Example data:

```json
{
  "WELCOME10": {
    "active": true,
    "type": "percent",
    "value": 10,
    "minOrder": 1000
  },
  "KV200": {
    "active": true,
    "type": "fixed",
    "value": 200,
    "minOrder": 2000
  }
}
```

Coupon discounts are calculated in the browser for display and stored with the order. For production, coupon eligibility and final totals must also be revalidated by a trusted server/Cloud Function before fulfilment.

## Required production configuration / integrations

The uploaded project did not include credentials or API contracts for these services, so they are not represented as already connected:
- Razorpay: requires merchant account, live/test keys, server-side order creation and webhook signature verification.
- Push notifications: requires Firebase Cloud Messaging setup, service-worker messaging and notification permission flow.
- WhatsApp Business messaging: requires approved WhatsApp Business API provider and templates.
- ERP write-back / stock reservation: requires the ERP API specification and authentication; existing ERP-fed catalogue path is preserved.
- Store locator / delivery promise: requires verified store addresses, courier/pincode service and shipping rules.
- Automated refunds, returns, loyalty, referrals, product reviews and staff roles: require agreed business rules and secure backend data model.
- Secure admin authorization: the current client uses the existing owner-email check. Production database rules should use Firebase custom claims or another server-enforced role; client-side checks alone are not security.

## Firebase setup

1. Confirm the Firebase web configuration in `firebase-config.js` is the intended project.
2. Enable Google Authentication and authorize the hosting domain.
3. Enable Realtime Database and configure restrictive production Security Rules.
4. Verify that only the owner/admin can write catalogue metadata and update all customer orders.
5. Deploy over HTTPS. Never put service-account credentials in this client project.

## Important

The ZIP is a working incremental upgrade of the source supplied, not a claim that every item in the 80-feature roadmap is production-integrated. Some roadmap items require external accounts, backend endpoints, ERP contracts, policy decisions or operational data. Those dependencies are listed above so they can be completed safely rather than simulated in the browser.
