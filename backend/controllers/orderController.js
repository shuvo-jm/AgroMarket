import pool from '../config/db.js';
import { createNotificationRecord } from './notificationController.js';
import { broadcastEvent } from '../socket/socketManager.js';

const validStatuses = [
  'PENDING', 'PROCESSING', 'READY_FOR_PICKUP',
  'SHIPPED', 'DELIVERED', 'CANCELLED'
];

const validPaymentMethods = ['BKASH', 'NAGAD', 'ROCKET', 'COD'];

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const getOrderItems = async (orderIds) => {
  if (!orderIds.length) return [];

  const [items] = await pool.query(
    `SELECT oi.*, p.title, p.title_bn, p.image_url, p.unit,
            s.farm_name, s.district AS farm_district,
            s.division AS farm_division, s.upazila AS farm_upazila,
            u.full_name AS farmer_name, u.phone AS farmer_phone
     FROM order_items oi
     JOIN products p ON oi.product_id = p.id
     JOIN sellers s ON oi.seller_id = s.id
     LEFT JOIN users u ON s.user_id = u.id
     WHERE oi.order_id IN (?)`,
    [orderIds]
  );

  return items;
};

const notifyOrder = async (orderId, orderNumber, buyerId, total, sellerMap) => {
  try {
    const [buyerRows] = await pool.query(
      'SELECT full_name FROM users WHERE id = ?', [buyerId]
    );
    const buyerName = buyerRows[0]?.full_name || 'সম্মানিত ক্রেতা';

    for (const [sellerId, data] of Object.entries(sellerMap)) {
      const [sellers] = await pool.query(
        'SELECT user_id FROM sellers WHERE id = ?', [sellerId]
      );

      if (sellers.length) {
        await createNotificationRecord({
          userId: sellers[0].user_id,
          sellerId: Number(sellerId),
          type: 'ORDER_NEW',
          title: `New Order Received! #${orderNumber}`,
          title_bn: `নতুন অর্ডার এসেছে! #${orderNumber}`,
          message: `Buyer ${buyerName} ordered ৳${data.subtotal.toLocaleString()} worth of produce.`,
          message_bn: `ক্রেতা ${buyerName} ৳${data.subtotal.toLocaleString()} টাকার পণ্য অর্ডার করেছেন।`,
          link: '/seller/orders'
        });
      }
    }

    await createNotificationRecord({
      userId: buyerId,
      type: 'ORDER_STATUS',
      title: `Order Placed Successfully! #${orderNumber}`,
      title_bn: `অর্ডার সম্পন্ন হয়েছে! #${orderNumber}`,
      message: `Your order for ৳${total.toLocaleString()} has been placed.`,
      message_bn: `আপনার ৳${total.toLocaleString()} টাকার অর্ডার গ্রহণ করা হয়েছে।`,
      link: '/account/orders'
    });

    broadcastEvent('new_order_placed', {
      orderId, orderNumber, totalAmount: total, buyerId
    });
  } catch (error) {
    console.error('Non-blocking order notification error:', error.message);
  }
};

// POST /api/orders
export const createOrder = async (req, res) => {
  if (req.user?.role !== 'buyer') {
    return res.status(403).json({ message: 'Only authenticated buyers can place orders.' });
  }

  const { items, fulfillmentType = 'DELIVERY', paymentMethod = 'COD', deliveryAddress } = req.body || {};

  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return res.status(400).json({ message: 'Cart must contain between 1 and 50 items.' });
  }

  if (!['DELIVERY', 'PICKUP'].includes(fulfillmentType)) {
    return res.status(400).json({ message: 'Invalid fulfillment type.' });
  }

  if (!validPaymentMethods.includes(paymentMethod)) {
    return res.status(400).json({ message: 'Invalid payment method.' });
  }

  if (fulfillmentType === 'DELIVERY' &&
      (typeof deliveryAddress !== 'string' || !deliveryAddress.trim())) {
    return res.status(400).json({ message: 'Delivery address is required.' });
  }

  const normalizedItems = [];
  for (const item of items) {
    const productId = parseId(item?.id);
    const quantity = Number(item?.quantity);

    if (!productId || !Number.isInteger(quantity) || quantity <= 0 || quantity > 10000) {
      return res.status(400).json({ message: 'Invalid product or quantity in cart.' });
    }

    normalizedItems.push({
      productId,
      quantity,
      selectedUnit: typeof item.selectedUnit === 'string' ? item.selectedUnit : item.unit
    });
  }

  const connection = await pool.getConnection();
  let transactionStarted = false;

  try {
    await connection.beginTransaction();
    transactionStarted = true;

    const buyerId = req.user.id;
    const orderNumber =
      `AGRO-${new Date().getFullYear()}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    let itemTotal = 0;
    const sellerMap = {};
    const stockEvents = [];

    // Lock and validate each product using authoritative database data.
    for (const item of normalizedItems) {
      const [lockedProducts] = await connection.query(
        'SELECT id, stock_quantity FROM products WHERE id = ? FOR UPDATE',
        [item.productId]
      );

      if (!lockedProducts.length) {
        throw Object.assign(new Error(`Product ${item.productId} was not found.`), { status: 400 });
      }

      const [products] = await connection.query(
        'SELECT * FROM v_active_products WHERE id = ?',
        [item.productId]
      );

      const product = products[0];
      if (!product || ['EXPIRED', 'OUT_OF_STOCK'].includes(product.computed_status)) {
        throw Object.assign(new Error('A product in your cart is no longer available.'), { status: 409 });
      }

      const multiplier =
        item.selectedUnit === 'mon' && product.unit === 'kg' ? 40 :
        item.selectedUnit === product.unit ? 1 : null;

      if (multiplier === null) {
        throw Object.assign(new Error(`Invalid unit selected for ${product.title}.`), { status: 400 });
      }

      const baseQuantity = item.quantity * multiplier;
      const stock = Number(lockedProducts[0].stock_quantity);

      if (!Number.isFinite(stock) || stock < baseQuantity) {
        throw Object.assign(new Error(`Insufficient stock for ${product.title}. Available stock: ${stock}.`), { status: 409 });
      }

      const unitPrice = Number(product.current_dynamic_price_bdt);
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        throw Object.assign(new Error(`Price is unavailable for ${product.title}.`), { status: 409 });
      }

      const subtotal = Number((unitPrice * baseQuantity).toFixed(2));
      itemTotal += subtotal;

      const [stockUpdate] = await connection.query(
        `UPDATE products SET stock_quantity = stock_quantity - ?
         WHERE id = ? AND stock_quantity >= ?`,
        [baseQuantity, item.productId, baseQuantity]
      );

      if (stockUpdate.affectedRows !== 1) {
        throw Object.assign(new Error(`Stock changed while ordering ${product.title}. Please retry.`), { status: 409 });
      }

      // Keep authoritative item data for insertion after order creation.
      item._sellerId = product.seller_id;
      item._baseQuantity = baseQuantity;
      item._unitPrice = unitPrice;
      item._subtotal = subtotal;

      if (!sellerMap[product.seller_id]) {
        sellerMap[product.seller_id] = { subtotal: 0, itemsCount: 0 };
      }
      sellerMap[product.seller_id].subtotal += subtotal;
      sellerMap[product.seller_id].itemsCount += baseQuantity;
      stockEvents.push({ productId: item.productId, quantity: baseQuantity });
    }

    const deliveryFee = fulfillmentType === 'DELIVERY' ? 100 : 0;
    const total = Number((itemTotal + deliveryFee).toFixed(2));

    const [orderResult] = await connection.query(
      `INSERT INTO orders
       (buyer_id, order_number, total_amount_bdt, fulfillment_type,
        payment_method, delivery_address, payment_status, order_status)
       VALUES (?, ?, ?, ?, ?, ?, 'PENDING', 'PENDING')`,
      [
        buyerId,
        orderNumber,
        total,
        fulfillmentType,
        paymentMethod,
        deliveryAddress?.trim() || 'Farm Gate Direct Collection'
      ]
    );

    const orderId = orderResult.insertId;

    // Insert order items with server-derived prices and seller IDs.
    for (const item of normalizedItems) {
      await connection.query(
        `INSERT INTO order_items
         (order_id, product_id, seller_id, quantity,
          unit_price_at_purchase_bdt, subtotal_bdt)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          orderId, item.productId, item._sellerId,
          item._baseQuantity, item._unitPrice, item._subtotal
        ]
      );
    }

    await connection.commit();
    transactionStarted = false;

    await notifyOrder(orderId, orderNumber, buyerId, total, sellerMap);

    broadcastEvent('produce_stock_updated', { items: stockEvents });

    return res.status(201).json({
      success: true,
      message: 'Demo order placed successfully. Payment remains pending until verified.',
      order: {
        id: orderId,
        orderNumber,
        totalAmount: total,
        fulfillmentType,
        paymentMethod,
        paymentStatus: 'PENDING',
        orderStatus: 'PENDING',
        createdAt: new Date().toISOString()
      }
    });
  } catch (error) {
    if (transactionStarted) {
      try { await connection.rollback(); } catch (rollbackError) {
        console.error('Order rollback error:', rollbackError.message);
      }
    }

    console.error('Order creation error:', error.message);
    return res.status(error.status || 500).json({
      message: error.status ? error.message : 'Failed to complete checkout.'
    });
  } finally {
    connection.release();
  }
};

// GET /api/orders/my-orders
export const getMyOrders = async (req, res) => {
  try {
    const [orders] = await pool.query(
      `SELECT * FROM orders
       WHERE buyer_id = ? AND COALESCE(deleted_by_buyer, 0) = 0
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    const items = await getOrderItems(orders.map(order => order.id));

    return res.json({
      orders: orders.map(order => ({
        ...order,
        items: items.filter(item => item.order_id === order.id)
      }))
    });
  } catch (error) {
    console.error('Order history error:', error.message);
    return res.status(500).json({ message: 'Failed to fetch order history.' });
  }
};

// GET /api/orders/:id
export const getOrderById = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid order ID.' });

    const [orders] = await pool.query(
      `SELECT * FROM orders
       WHERE id = ? AND buyer_id = ?
       AND COALESCE(deleted_by_buyer, 0) = 0`,
      [id, req.user.id]
    );

    if (!orders.length) return res.status(404).json({ message: 'Order not found.' });

    const items = await getOrderItems([id]);
    return res.json({ order: { ...orders[0], items } });
  } catch (error) {
    console.error('Order detail error:', error.message);
    return res.status(500).json({ message: 'Failed to fetch order.' });
  }
};

// POST /api/orders/:id/reorder
export const reorderOrder = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid order ID.' });

    const [ownedOrders] = await pool.query(
      'SELECT id FROM orders WHERE id = ? AND buyer_id = ?',
      [id, req.user.id]
    );
    if (!ownedOrders.length) return res.status(404).json({ message: 'Order not found.' });

    const [items] = await pool.query(
      `SELECT oi.product_id, oi.quantity, p.*
       FROM order_items oi
       JOIN v_active_products p ON oi.product_id = p.id
       WHERE oi.order_id = ? AND p.computed_status NOT IN ('EXPIRED', 'OUT_OF_STOCK')`,
      [id]
    );

    return res.json({
      success: true,
      items: items.map(item => ({
        id: item.product_id,
        title: item.title,
        title_bn: item.title_bn,
        image_url: item.image_url,
        unit: item.unit,
        selectedUnit: item.unit,
        unitPrice: Number(item.current_dynamic_price_bdt),
        basePrice: item.base_price_bdt,
        farm_name: item.farm_name,
        farm_district: item.farm_district,
        quantity: item.quantity
      }))
    });
  } catch (error) {
    console.error('Reorder error:', error.message);
    return res.status(500).json({ message: 'Failed to reorder items.' });
  }
};

// PATCH /api/orders/:id/status — admin only
export const updateOrderStatus = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    const { status } = req.body || {};

    if (!id) return res.status(400).json({ message: 'Invalid order ID.' });
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }

    const [result] = await pool.query(
      'UPDATE orders SET order_status = ? WHERE id = ?',
      [status, id]
    );

    if (!result.affectedRows) return res.status(404).json({ message: 'Order not found.' });

    const [orders] = await pool.query(
      'SELECT buyer_id, order_number FROM orders WHERE id = ?', [id]
    );

    if (orders.length) {
      await createNotificationRecord({
        userId: orders[0].buyer_id,
        type: 'ORDER_STATUS',
        title: `Order Update: #${orders[0].order_number}`,
        title_bn: `অর্ডার আপডেট: #${orders[0].order_number}`,
        message: `Your order status changed to ${status}.`,
        message_bn: `আপনার অর্ডারের বর্তমান অবস্থা: ${status}।`,
        link: '/account/orders'
      }).catch(error => console.error('Status notification error:', error.message));
    }

    return res.json({ success: true, status });
  } catch (error) {
    console.error('Order status error:', error.message);
    return res.status(500).json({ message: 'Failed to update order status.' });
  }
};

// PATCH /api/orders/:id/confirm-payment
export const confirmOrderPayment = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid order ID.' });

    const [orders] = await pool.query(
      'SELECT * FROM orders WHERE id = ?', [id]
    );
    if (!orders.length) return res.status(404).json({ message: 'Order not found.' });

    const order = orders[0];

    if (order.payment_method !== 'COD' ||
        order.order_status !== 'DELIVERED' ||
        order.payment_status !== 'PENDING') {
      return res.status(409).json({
        message: 'Only delivered, unpaid COD orders can be confirmed.'
      });
    }

    if (req.user.role === 'buyer') {
      if (Number(order.buyer_id) !== Number(req.user.id)) {
        return res.status(404).json({ message: 'Order not found.' });
      }
    } else if (req.user.role === 'seller') {
      const sellerId = Number(req.user.sellerProfile?.id);
      if (!sellerId) return res.status(403).json({ message: 'Seller profile required.' });

      const [sellerItems] = await pool.query(
        'SELECT id FROM order_items WHERE order_id = ? AND seller_id = ? LIMIT 1',
        [id, sellerId]
      );
      if (!sellerItems.length) return res.status(404).json({ message: 'Order not found.' });
    } else {
      return res.status(403).json({ message: 'Buyer or associated seller access required.' });
    }

    const [update] = await pool.query(
      `UPDATE orders SET payment_status = 'PAID'
       WHERE id = ? AND payment_method = 'COD'
       AND order_status = 'DELIVERED' AND payment_status = 'PENDING'`,
      [id]
    );

    if (!update.affectedRows) {
      return res.status(409).json({ message: 'Payment has already been confirmed or order state changed.' });
    }

    const [sellerRows] = await pool.query(
      `SELECT DISTINCT s.id, s.user_id
       FROM order_items oi JOIN sellers s ON oi.seller_id = s.id
       WHERE oi.order_id = ?`,
      [id]
    );

    for (const seller of sellerRows) {
      await createNotificationRecord({
        userId: seller.user_id,
        sellerId: seller.id,
        type: 'ORDER_STATUS',
        title: `COD Payment Confirmed! #${order.order_number}`,
        title_bn: `COD পেমেন্ট নিশ্চিত হয়েছে! #${order.order_number}`,
        message: `COD payment for order #${order.order_number} was confirmed.`,
        message_bn: `#${order.order_number} অর্ডারের COD পেমেন্ট নিশ্চিত হয়েছে।`,
        link: '/seller/orders'
      }).catch(error => console.error('Seller payment notification error:', error.message));
    }

    await createNotificationRecord({
      userId: order.buyer_id,
      type: 'ORDER_STATUS',
      title: `Payment Confirmed! #${order.order_number}`,
      title_bn: `পেমেন্ট নিশ্চিত হয়েছে! #${order.order_number}`,
      message: `COD payment for order #${order.order_number} has been recorded.`,
      message_bn: `#${order.order_number} অর্ডারের পেমেন্ট সংরক্ষিত হয়েছে।`,
      link: '/account/orders'
    }).catch(error => console.error('Buyer payment notification error:', error.message));

    return res.json({
      success: true,
      message: 'COD payment confirmed.',
      order: { id, payment_status: 'PAID', order_status: 'DELIVERED' }
    });
  } catch (error) {
    console.error('Payment confirmation error:', error.message);
    return res.status(500).json({ message: 'Failed to confirm payment.' });
  }
};

// DELETE /api/orders/:id — buyer's own order only
export const softDeleteOrder = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid order ID.' });

    const [result] = await pool.query(
      `UPDATE orders
       SET deleted_by_buyer = 1,
           deleted_at = NOW(),
           is_deleted = CASE WHEN deleted_by_seller = 1 THEN 1 ELSE 0 END
       WHERE id = ? AND buyer_id = ?
       AND COALESCE(deleted_by_buyer, 0) = 0`,
      [id, req.user.id]
    );

    if (!result.affectedRows) return res.status(404).json({ message: 'Order not found.' });

    return res.json({ success: true, message: 'Order removed from your order history.' });
  } catch (error) {
    console.error('Order delete error:', error.message);
    return res.status(500).json({ message: 'Failed to delete order.' });
  }
};
