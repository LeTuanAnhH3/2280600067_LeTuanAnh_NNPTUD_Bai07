const express = require('express');
const mongoose = require('mongoose');
const app = express();

app.use(express.json());

// KẾT NỐI DATABASE (Dùng link bạn vừa cung cấp)
const URI = "mongodb+srv://admin:password123.@cluster0.yfd0pvq.mongodb.net/InventoryManager?retryWrites=true&w=majority";

mongoose.connect(URI)
    .then(() => console.log("✅ Đã kết nối MongoDB Atlas thành công!"))
    .catch(err => console.error("❌ Lỗi kết nối:", err));

// --- MODELS ---
const productSchema = new mongoose.Schema({
    name: { type: String, required: true },
    price: { type: Number, default: 0 }
});

const inventorySchema = new mongoose.Schema({
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, unique: true },
    stock: { type: Number, min: 0, default: 0 },
    reserved: { type: Number, min: 0, default: 0 },
    soldCount: { type: Number, min: 0, default: 0 }
});

const Product = mongoose.model('Product', productSchema);
const Inventory = mongoose.model('Inventory', inventorySchema);

// --- ROUTES ---

// 1. Tạo Product (Tự động tạo Inventory tương ứng)
app.post('/products', async (req, res) => {
    try {
        const newProduct = await Product.create(req.body);
        // Yêu cầu: Mỗi khi tạo product thì sẽ tạo 1 inventory tương ứng
        await Inventory.create({ product: newProduct._id });
        res.status(201).json(newProduct);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// 2. Get All Inventory (Join với Product)
app.get('/inventory', async (req, res) => {
    const data = await Inventory.find().populate('product');
    res.json(data);
});

// 3. Add Stock
app.post('/inventory/add-stock', async (req, res) => {
    const { product, quantity } = req.body;
    const inv = await Inventory.findOneAndUpdate(
        { product },
        { $inc: { stock: quantity } },
        { new: true }
    );
    res.json(inv);
});

// 4. Remove Stock
app.post('/inventory/remove-stock', async (req, res) => {
    const { product, quantity } = req.body;
    const inv = await Inventory.findOneAndUpdate(
        { product, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { new: true }
    );
    res.json(inv || { error: "Không đủ hàng để xóa" });
});

// 5. Reservation (Giảm stock, tăng reserved)
app.post('/inventory/reservation', async (req, res) => {
    const { product, quantity } = req.body;
    const inv = await Inventory.findOneAndUpdate(
        { product, stock: { $gte: quantity } },
        { $inc: { stock: -quantity, reserved: quantity } },
        { new: true }
    );
    res.json(inv || { error: "Không đủ hàng để đặt trước" });
});

// 6. Sold (Giảm reserved, tăng soldCount)
app.post('/inventory/sold', async (req, res) => {
    const { product, quantity } = req.body;
    const inv = await Inventory.findOneAndUpdate(
        { product, reserved: { $gte: quantity } },
        { $inc: { reserved: -quantity, soldCount: quantity } },
        { new: true }
    );
    res.json(inv || { error: "Số lượng đặt trước không đủ để bán" });
});

const PORT = 3000;
app.listen(PORT, () => console.log(`🚀 Server chạy tại http://localhost:${PORT}`));