# Kaushal Vastralaya — 80-feature roadmap and delivery status

## Phase 1 — Customer shopping experience
- [x] Premium home and responsive storefront
- [x] Advanced product catalogue and search
- [x] Category and price filters
- [x] Sorting and stock visibility
- [x] Wishlist/favourites
- [x] Recently viewed (device-local)
- [x] Product comparison (up to 3)
- [ ] Product reviews and ratings (requires review moderation/data model)
- [ ] Product variants / size-colour inventory (requires ERP variant contract)
- [ ] Product image zoom/gallery (requires multi-image product data)
- [ ] Personalized recommendation engine
- [ ] Voice search
- [ ] Product detail pages and full comparison

## Phase 2 — Orders and payments
- [x] Existing checkout and order creation
- [x] UPI QR with manual payment verification
- [x] Cash on Delivery selection
- [x] Customer order history/status
- [x] Coupon calculation when Firebase coupon metadata is configured
- [x] Order invoice/order data foundation
- [ ] Razorpay gateway (merchant keys + trusted backend/webhooks required)
- [ ] Automated payment verification/refunds
- [ ] Return/exchange workflow
- [ ] Shipping and pincode service integration
- [ ] Multiple saved addresses
- [ ] Server-side coupon validation
- [ ] Automated invoice PDF generation

## Phase 3 — Admin dashboard
- [x] Existing owner-gated dashboard
- [x] Live product and stock view
- [x] Publish/unpublish catalogue items
- [x] Order and payment status controls
- [x] Order value and pending payment indicators
- [x] Orders CSV export
- [ ] Sales date-range charts and downloadable reports
- [ ] Coupon and promotional banner editor
- [ ] Staff roles and custom-claim authorization
- [ ] Return/refund approval queue
- [ ] Product import/export workflow

## Phase 4 — Customer engagement
- [x] Customer order status display
- [x] Customer support email link
- [ ] FCM push notifications
- [ ] WhatsApp Business notifications/support
- [ ] Abandoned-cart reminders
- [ ] Loyalty points and referral rewards
- [ ] Birthday/personalized offers
- [ ] Customer feedback workflow

## Phase 5 — Premium features
- [x] Premium black/gold visual direction
- [x] Responsive PWA installability
- [x] Recently viewed and compare
- [ ] Dark/light theme switch
- [ ] Hindi/English localization
- [ ] Flash sales/countdown
- [ ] Store locator
- [ ] Frequently bought together
- [ ] SEO product pages and structured metadata
- [ ] Live support/chat

## Phase 6 — Security and integrations
- [x] Existing Firebase Authentication retained
- [x] Existing Firebase catalogue/order paths retained
- [x] Existing ERP-fed catalogue flow retained
- [x] Input escaping and stock checks in storefront
- [ ] Production Firebase Security Rules review/deployment
- [ ] Server-enforced admin claims
- [ ] ERP stock reservation/write-back API
- [ ] Cloud Function payment validation
- [ ] Automated backups and monitoring
- [ ] Error telemetry and operational alerts

## External dependencies
See `README-UPGRADE.md` for required provider accounts, API keys, ERP contracts and security configuration. Items marked [ ] are not presented as live integrations.
