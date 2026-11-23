const express = require("express");
const cors = require("cors");

// Import các modules Router
const productRoutes = require("./routes/productRoutes");
const userRoutes = require("./routes/userRoutes");
const orderRoutes = require("./routes/orderRoutes");
const aiRoutes = require("./routes/aiRoutes");
const cartRoutes = require("./routes/cartRoutes");

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// ==========================================
// ĐỊNH TUYẾN (ROUTES)
// ==========================================
app.use("/api/products", productRoutes);
app.use("/api/users", userRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/cart", cartRoutes);

// ==========================================
// KHỞI ĐỘNG SERVER
// ==========================================
// Kiểm tra nhanh backend còn sống (dùng sau khi deploy)
app.get("/api/health", (req, res) => res.json({ ok: true }));

// Tài liệu API: Swagger UI tại /api/docs, spec JSON tại /api/docs/openapi.json
const openapi = require("./docs/openapi");
app.get("/api/docs/openapi.json", (req, res) => res.json(openapi));
app.get(["/api/docs", "/docs"], (req, res) => {
  res.type("html").send(`<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Laptop Store API Docs</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css"></head>
<body><div id="swagger-ui"></div>
<script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
<script>SwaggerUIBundle({ url: "/api/docs/openapi.json", dom_id: "#swagger-ui", docExpansion: "list", tryItOutEnabled: true });</script>
</body></html>`);
});

// Chạy trực tiếp (npm run dev / npm start) → mở cổng như bình thường.
// Trên Vercel, api/index.js import app này và chạy dạng serverless function.
if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Backend đang chạy tại: http://localhost:${PORT}`);
  });
}

module.exports = app;
