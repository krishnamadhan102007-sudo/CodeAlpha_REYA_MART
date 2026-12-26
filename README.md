# REYA MART — Full-stack e-commerce project

A Node.js + Express + MongoDB shopping website with a responsive Liquid Glass UI, system-aware light/dark theme, MongoDB-backed customer cart, order history, admin tools and Razorpay test-mode payment integration. It includes a basic PWA shell so the site can be installed from supported browsers.

## Requirements
- Node.js 18 or newer
- MongoDB Atlas or local MongoDB
- Razorpay account with **Test Mode** API credentials for online payment testing

## Setup (Windows / VS Code)
1. Extract the ZIP and open the `REYA-MART` folder in VS Code.
2. Open the terminal in this folder.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Copy `.env.example` to `.env`.
5. Set `MONGODB_URI` to your own MongoDB connection string.
6. Set `SESSION_SECRET` to a long random secret (at least 32 characters).
7. Add your Razorpay **test** `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Do not use live credentials for development.
8. Set a unique `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` (at least 12 characters) for the administrator account. Never use the example placeholder password.
9. Create the administrator account once:
   ```bash
   npm run admin:create
   ```
   The script creates an admin user with a bcrypt-hashed password. It will not promote an existing customer account or overwrite an existing admin password.
10. Start:
   ```bash
   npm run dev
   ```
11. Open `http://localhost:5000`.

## Seed sample products
In a second terminal:
```bash
npm run seed
```
The seed script updates sample products by SKU and is safe to rerun.

## Main pages
- `/` — storefront
- `/products.html` — catalogue, search, categories and product details
- `/cart.html` — customer cart
- `/checkout.html` — address and Razorpay checkout
- `/orders.html` — order history
- `/account.html` — customer profile
- `/admin.html` — administrator dashboard (sign in using the admin email and password configured in `.env`)

## Payment flow
1. Customer must be logged in and have items in the MongoDB cart.
2. Server reads current product prices and stock from MongoDB and creates a pending order.
3. Server creates a Razorpay order in INR and returns only the public key ID to the browser.
4. Razorpay Checkout opens.
5. Browser sends the provider response to `/api/payments/verify`.
6. Server verifies the HMAC-SHA256 signature using the private key, atomically claims the pending order, decrements stock and clears the cart.

Only test-mode payments are intended for local development. A live deployment requires an approved merchant account, live keys configured as server environment variables, HTTPS, production cookie settings, monitoring, backups, webhook reconciliation, refund handling and legal/business review. Never commit `.env` or expose `RAZORPAY_KEY_SECRET` in frontend code.

## API overview
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/products`, `GET /api/products/:id`
- `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/:productId`, `DELETE /api/cart/items/:productId`
- `POST /api/payments/create-order`, `POST /api/payments/verify`
- `GET /api/orders/mine`, `GET /api/orders/:id`, `PATCH /api/orders/:id/cancel`
- Admin: `/api/admin/dashboard`, `/api/admin/orders`, `/api/admin/products`

## Verification checklist
- [ ] Register a customer and log in.
- [ ] Add products from the catalogue; refresh and confirm the cart persists.
- [ ] Change quantities and remove products.
- [ ] Try checkout with an empty cart (must be blocked).
- [ ] Configure Razorpay test keys and complete a successful test payment.
- [ ] Confirm order appears in My Orders and stock decreases once.
- [ ] Test a failed or dismissed payment; confirm no order is marked paid.
- [ ] Log in as admin; add a product and update order status.
- [ ] Test system light/dark theme and manual theme toggle.
- [ ] Test responsive layout on a phone-sized viewport.

## Current scope and production note
This is a development project, not a certified production commerce platform. Razorpay test integration requires your own test credentials. The project does not include automated refunds, webhook reconciliation, tax invoices, shipping carrier integrations, or production monitoring. Those must be implemented and tested before accepting real payments.


## Seed the expanded product catalogue

The product seed now includes **200 additional products** across Mobiles, Laptops, Audio,
Smartwatches, Accessories, Chargers, Tablets, Home & Kitchen, Fashion and Gaming.
The six original sample products are retained, for 206 products in the seed.

1. Ensure `.env` contains a valid `MONGODB_URI`.
2. From the project root, run:

```bash
npm install
npm run seed
```

The seed is safe to run more than once: it updates or inserts by SKU and does not delete
other products. Product photos use category-matched external LoremFlickr image URLs with
unique lock values; internet access is required for those images to load. If an external
image service is unavailable, the product card displays an image-unavailable fallback.


## Local product images (206 items)

This package includes 206 locally stored SVG product illustrations in `uploads/products/`.
Each product record uses a local image path such as `/uploads/products/RM1001.svg`.
The images do not depend on LoremFlickr or another external image host.

After extracting the project and configuring `.env`, run:

```bash
npm install
npm run seed
npm run dev
```

The seed command updates each product's `imageUrl` in MongoDB as well as the product catalogue data. Then open `http://localhost:5000/products.html`.
