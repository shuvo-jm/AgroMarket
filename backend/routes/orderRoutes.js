import express from 'express';
import {
  createOrder,
  getMyOrders,
  getOrderById,
  reorderOrder,
  updateOrderStatus,
  confirmOrderPayment,
  softDeleteOrder
} from '../controllers/orderController.js';
import {
  verifyToken,
  requireRole,
  requireSellerProfile
} from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/', verifyToken, requireRole('buyer'), createOrder);
router.get('/my-orders', verifyToken, requireRole('buyer'), getMyOrders);
router.post('/:id/reorder', verifyToken, requireRole('buyer'), reorderOrder);
router.get('/:id', verifyToken, requireRole('buyer'), getOrderById);
router.patch('/:id/status', verifyToken, requireRole('admin'), updateOrderStatus);
router.patch(
  '/:id/confirm-payment',
  verifyToken,
  (req, res, next) => {
    if (req.user?.role === 'seller') return requireSellerProfile(req, res, next);
    return requireRole('buyer')(req, res, next);
  },
  confirmOrderPayment
);
router.delete('/:id', verifyToken, requireRole('buyer'), softDeleteOrder);

export default router;
