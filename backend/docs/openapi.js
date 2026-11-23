// OpenAPI 3 spec cho backend. Hiển thị tại /api/docs (Swagger UI), JSON tại /api/docs/openapi.json
const id = (name, desc) => ({ name, in: "path", required: true, description: desc, schema: { type: "integer" } });
const json = (schema, example) => ({ content: { "application/json": { schema, ...(example ? { example } : {}) } } });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const ok = (description, schema) => ({ description, ...(schema ? json(schema) : {}) });
const err = (description) => ({ description, ...json(ref("Error")) });

module.exports = {
  openapi: "3.0.3",
  info: {
    title: "Laptop Store API",
    version: "1.0.0",
    description:
      "Backend Express cho website bán laptop có AI (semantic search, trợ lý RAG, nhãn giá XGBoost).\n\n" +
      "**Lưu ý:** bản prototype chưa có xác thực phía server; các route ghi (Admin) chưa kiểm tra quyền.",
  },
  servers: [{ url: "/", description: "Server hiện tại" }],
  tags: [
    { name: "Health" }, { name: "Products" }, { name: "Users" },
    { name: "Cart" }, { name: "Orders" }, { name: "AI" },
  ],
  paths: {
    "/api/health": {
      get: { tags: ["Health"], summary: "Kiểm tra backend còn sống", responses: { 200: ok("OK", { type: "object", properties: { ok: { type: "boolean" } } }) } },
    },

    "/api/products": {
      get: {
        tags: ["Products"], summary: "Danh sách sản phẩm",
        parameters: [{ name: "search", in: "query", required: false, description: "Tìm trong name và search_text", schema: { type: "string" } }],
        responses: { 200: ok("Mảng sản phẩm", { type: "array", items: ref("Product") }), 500: err("Lỗi server") },
      },
      post: {
        tags: ["Products"], summary: "(Admin) Thêm sản phẩm",
        description: "Tự tạo brand/category nếu chưa có, sau đó thử tạo embedding. Nhãn giá XGBoost chỉ có sau khi chạy lại ml/train_price_model.py.",
        requestBody: { required: true, ...json(ref("ProductInput"), { name: "ASUS Zenbook 14", brand: "ASUS", category: "Ultrabook", price_vnd: 24990000, ram_gb: 16, ssd_gb: 512, weight_kg: 1.2, battery_wh: 75 }) },
        responses: { 200: ok("Đã thêm", { type: "object", properties: { success: { type: "boolean" }, product: ref("Product") } }), 500: err("Lỗi (ví dụ thiếu name)") },
      },
    },
    "/api/products/{id}": {
      get: {
        tags: ["Products"], summary: "Chi tiết sản phẩm", parameters: [id("id", "product_id")],
        responses: { 200: ok("Sản phẩm", ref("Product")), 404: err("Không tìm thấy"), 500: err("Lỗi server") },
      },
      delete: {
        tags: ["Products"], summary: "(Admin) Xóa sản phẩm", parameters: [id("id", "product_id")],
        responses: { 200: ok("Đã xóa", ref("Message")), 500: err("Lỗi") },
      },
    },

    "/api/users": {
      get: { tags: ["Users"], summary: "(Admin) Danh sách người dùng", responses: { 200: ok("Mảng user", { type: "array", items: ref("User") }), 500: err("Lỗi") } },
    },
    "/api/users/register": {
      post: {
        tags: ["Users"], summary: "Đăng ký",
        description: "Nếu email/username không có '@' thì tự thêm '@gmail.com'. Vai trò luôn là user.",
        requestBody: { required: true, ...json({ type: "object", required: ["password"], properties: { email: { type: "string" }, username: { type: "string" }, password: { type: "string" }, full_name: { type: "string" }, phone: { type: "string" }, address: { type: "string" } } }, { email: "khach@gmail.com", password: "123456", full_name: "Nguyễn Văn A" }) },
        responses: { 200: ok("Thành công", ref("UserResult")), 400: err("Thiếu thông tin hoặc email đã tồn tại"), 500: err("Lỗi") },
      },
    },
    "/api/users/login": {
      post: {
        tags: ["Users"], summary: "Đăng nhập",
        description: "Nhận email đầy đủ hoặc phần trước '@'. Phản hồi không có token.",
        requestBody: { required: true, ...json({ type: "object", required: ["password"], properties: { email: { type: "string" }, username: { type: "string" }, password: { type: "string" } } }, { email: "admin@gmail.com", password: "123456" }) },
        responses: { 200: ok("Thành công", ref("UserResult")), 401: err("Sai tài khoản hoặc mật khẩu"), 500: err("Lỗi") },
      },
    },
    "/api/users/change-password": {
      post: {
        tags: ["Users"], summary: "Đổi mật khẩu",
        requestBody: { required: true, ...json({ type: "object", required: ["user_id", "current_password", "new_password"], properties: { user_id: { type: "integer" }, current_password: { type: "string" }, new_password: { type: "string", minLength: 6 } } }) },
        responses: { 200: ok("Đã đổi", ref("Message")), 400: err("Thiếu thông tin, mật khẩu mới < 6 ký tự, trùng mật khẩu cũ, hoặc sai mật khẩu hiện tại"), 500: err("Lỗi") },
      },
    },
    "/api/users/{id}": {
      put: {
        tags: ["Users"], summary: "Cập nhật hồ sơ", parameters: [id("id", "user_id")],
        requestBody: { required: true, ...json({ type: "object", properties: { full_name: { type: "string" }, email: { type: "string" }, phone: { type: "string" }, address: { type: "string" } } }) },
        responses: { 200: ok("Đã cập nhật", ref("UserResult")), 404: err("Không tìm thấy"), 500: err("Lỗi") },
      },
      delete: {
        tags: ["Users"], summary: "(Admin) Xóa người dùng", parameters: [id("id", "user_id")],
        responses: { 200: ok("Đã xóa", ref("Message")), 500: err("Lỗi") },
      },
    },

    "/api/cart/calculate": {
      post: {
        tags: ["Cart"], summary: "Tính giá giỏ hàng từ database",
        description: "1–50 dòng, số lượng mỗi sản phẩm 1–20, phải đủ tồn kho. Giá do trình duyệt gửi bị bỏ qua.",
        requestBody: { required: true, ...json(ref("CartInput"), { items: [{ product_id: 1, quantity: 2 }] }) },
        responses: { 200: ok("Báo giá", ref("CartQuote")), 400: err("Giỏ không hợp lệ / không đủ hàng"), 500: err("Lỗi") },
      },
    },

    "/api/orders": {
      get: { tags: ["Orders"], summary: "(Admin) Tất cả đơn hàng, kèm sản phẩm", responses: { 200: ok("Mảng đơn", { type: "array", items: ref("Order") }), 500: err("Lỗi") } },
      post: {
        tags: ["Orders"], summary: "Đặt hàng (checkout)",
        description: "Tính lại giá từ database và kiểm tra tồn kho trong transaction. Trạng thái ban đầu 'Chờ duyệt'. Chưa trừ tồn kho, chưa có cổng thanh toán.",
        requestBody: { required: true, ...json({ allOf: [ref("CartInput"), { type: "object", properties: { userId: { type: "integer" }, phone: { type: "string" }, shipping_address: { type: "string" } } }] }, { userId: 1, phone: "0900000000", shipping_address: "TP.HCM", items: [{ product_id: 1, quantity: 1 }] }) },
        responses: { 200: ok("Đã tạo đơn", { type: "object", properties: { success: { type: "boolean" }, orderId: { type: "integer" }, order: ref("Order") } }), 400: err("Giỏ không hợp lệ / không đủ hàng"), 500: err("Lỗi") },
      },
    },
    "/api/orders/user/{userId}": {
      get: { tags: ["Orders"], summary: "Đơn hàng của một người dùng", parameters: [id("userId", "user_id")], responses: { 200: ok("Mảng đơn", { type: "array", items: ref("Order") }), 500: err("Lỗi") } },
    },
    "/api/orders/{id}/status": {
      put: {
        tags: ["Orders"], summary: "(Admin) Đổi trạng thái đơn", parameters: [id("id", "order_id")],
        requestBody: { required: true, ...json({ type: "object", properties: { status: { type: "string", enum: ["Chờ duyệt", "Đang giao", "Đã giao", "Đã hủy"] } } }, { status: "Đang giao" }) },
        responses: { 200: ok("Đã cập nhật", { type: "object", properties: { success: { type: "boolean" }, order: ref("Order") } }), 500: err("Lỗi") },
      },
    },
    "/api/orders/{id}": {
      delete: { tags: ["Orders"], summary: "(Admin) Xóa đơn", parameters: [id("id", "order_id")], responses: { 200: ok("Đã xóa", ref("Message")), 500: err("Lỗi") } },
    },

    "/api/ai/search": {
      post: {
        tags: ["AI"], summary: "Tìm kiếm ngữ nghĩa",
        description: "Gemini trích intent → lọc SQL (luôn stock_quantity > 0) → pgvector xếp hạng cosine, tối đa 20. Nếu Gemini/vector lỗi thì mode = keyword.",
        requestBody: { required: true, ...json({ type: "object", required: ["query"], properties: { query: { type: "string", minLength: 2, maxLength: 500 } } }, { query: "Laptop nhẹ để học, pin tốt, dưới 20 triệu" }) },
        responses: {
          200: ok("Kết quả", { type: "object", properties: { products: { type: "array", items: ref("Product") }, mode: { type: "string", enum: ["semantic", "keyword"] }, intent: ref("Intent"), aiAvailable: { type: "boolean" } } }),
          400: err("Câu tìm kiếm phải dài 2–500 ký tự"), 500: err("Lỗi"),
        },
      },
    },
    "/api/ai/assistant": {
      post: {
        tags: ["AI"], summary: "Trợ lý mua sắm (RAG)",
        description: "Lấy tối đa 5 ứng viên từ catalog, Gemini giải thích; chỉ nhận product_id thuộc tập ứng viên, tối đa 3 gợi ý. Giá/tồn kho lấy từ PostgreSQL.",
        requestBody: { required: true, ...json({ type: "object", required: ["message"], properties: { message: { type: "string", minLength: 2, maxLength: 500 }, history: { type: "array", maxItems: 6, items: { type: "object", properties: { role: { type: "string", enum: ["user", "assistant"] }, content: { type: "string" } } } } } }, { message: "Mình cần laptop học lập trình dưới 25 triệu", history: [] }) },
        responses: {
          200: ok("Tư vấn", { type: "object", properties: { intro: { type: "string" }, recommendations: { type: "array", items: { type: "object", properties: { product: ref("Product"), reason: { type: "string" } } } }, followUp: { type: "string" }, mode: { type: "string", enum: ["semantic", "keyword"] }, intent: ref("Intent") } }),
          400: err("Tin nhắn phải dài 2–500 ký tự"), 500: err("Trợ lý không khả dụng"),
        },
      },
    },
  },
  components: {
    schemas: {
      Error: { type: "object", properties: { success: { type: "boolean" }, message: { type: "string" } } },
      Message: { type: "object", properties: { success: { type: "boolean" }, message: { type: "string" } } },
      Product: {
        type: "object",
        properties: {
          id: { type: "integer" }, product_id: { type: "integer" }, name: { type: "string" }, model: { type: "string" },
          brand: { type: "string" }, category: { type: "string" }, price: { type: "number" }, price_vnd: { type: "number" },
          stock_quantity: { type: "integer" }, image: { type: "string" }, cpu: { type: "string" }, gpu: { type: "string" },
          ram_gb: { type: "integer" }, ssd_gb: { type: "integer" }, screen_size_in: { type: "number" }, resolution: { type: "string" },
          refresh_rate_hz: { type: "integer" }, weight_kg: { type: "number" }, battery_wh: { type: "number" }, description: { type: "string" },
          predicted_price_vnd: { type: "number", nullable: true, description: "Giá XGBoost dự đoán" },
          price_ratio: { type: "number", nullable: true, description: "giá thật / giá dự đoán" },
          price_label: { type: "string", nullable: true, enum: ["good", "fair", "high"] },
          similarity: { type: "number", description: "Chỉ có ở AI search mode semantic" },
        },
      },
      ProductInput: {
        type: "object", required: ["name"],
        properties: {
          name: { type: "string" }, model: { type: "string" }, brand: { type: "string" }, category: { type: "string" },
          price_vnd: { type: "number" }, stock_quantity: { type: "integer" }, image_url: { type: "string" }, cpu: { type: "string" },
          gpu: { type: "string" }, gpu_vram_gb: { type: "number" }, ram_gb: { type: "integer" }, ssd_gb: { type: "integer" },
          hdd_gb: { type: "integer" }, screen_size_in: { type: "number" }, panel_type: { type: "string" }, resolution: { type: "string" },
          refresh_rate_hz: { type: "integer" }, weight_kg: { type: "number" }, battery_wh: { type: "number" },
          operating_system: { type: "string" }, description: { type: "string" },
        },
      },
      User: { type: "object", properties: { id: { type: "integer" }, user_id: { type: "integer" }, full_name: { type: "string" }, email: { type: "string" }, phone: { type: "string" }, address: { type: "string" }, role: { type: "string", enum: ["user", "admin"] } } },
      UserResult: { type: "object", properties: { success: { type: "boolean" }, user: ref("User") } },
      CartInput: { type: "object", required: ["items"], properties: { items: { type: "array", minItems: 1, maxItems: 50, items: { type: "object", required: ["product_id", "quantity"], properties: { product_id: { type: "integer" }, quantity: { type: "integer", minimum: 1, maximum: 20 } } } } } },
      CartQuote: { type: "object", properties: { items: { type: "array", items: { type: "object", properties: { product_id: { type: "integer" }, name: { type: "string" }, quantity: { type: "integer" }, unit_price: { type: "number" }, subtotal: { type: "number" } } } }, total_amount: { type: "number" } } },
      Order: { type: "object", properties: { id: { type: "integer" }, order_id: { type: "integer" }, user_id: { type: "integer", nullable: true }, total_amount: { type: "number" }, status: { type: "string" }, shipping_address: { type: "string" }, phone: { type: "string" }, created_at: { type: "string" } } },
      Intent: { type: "object", properties: { keywords: { type: "string" }, brand: { type: "string" }, category: { type: "string" }, min_price_vnd: { type: "integer" }, max_price_vnd: { type: "integer" }, min_ram_gb: { type: "integer" }, min_ssd_gb: { type: "integer" }, max_weight_kg: { type: "number" }, min_refresh_rate_hz: { type: "integer" }, dedicated_gpu: { type: "boolean" } } },
    },
  },
};
