import express from 'express';
import {
  getStorefront,
  getSellerDashboardStats,
  getSellerProducts,
  getSellerProductById,
  createProduct,
  updateProduct,
  updateProductStock,
  deleteProduct,
  getSellerOrders,
  updateSellerOrderStatus,
  getSellerProfile,
  updateSellerProfile,
  softDeleteSellerOrder
} from '../controllers/sellerController.js';

import {
  verifyToken,
  requireRole,
  requireSellerProfile
} from '../middleware/authMiddleware.js';

const router = express.Router();

// Public storefront remains accessible without login.
router.get('/storefront/:sellerId', getStorefront);

// All seller portal routes require a valid seller account and profile.
router.use(verifyToken);
router.use(requireRole('seller'));
router.use(requireSellerProfile);

router.get('/dashboard', getSellerDashboardStats);

router.get('/products', getSellerProducts);
router.get('/products/:id', getSellerProductById);
router.post('/products', createProduct);
router.put('/products/:id', updateProduct);
router.patch('/products/:id/stock', updateProductStock);
router.delete('/products/:id', deleteProduct);

router.get('/orders', getSellerOrders);
router.patch('/orders/:id/status', updateSellerOrderStatus);
router.delete('/orders/:id', softDeleteSellerOrder);

router.get('/profile', getSellerProfile);
router.put('/profile', updateSellerProfile);

export default router;
