
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef
} from 'react';

const CartContext = createContext(null);

const CART_STORAGE_KEY = 'agromarket_cart';

// Safely load cart data from LocalStorage
const loadCartFromStorage = () => {
  try {
    if (typeof window === 'undefined') return [];

    const saved = localStorage.getItem(CART_STORAGE_KEY);

    if (!saved) return [];

    const parsedCart = JSON.parse(saved);

    return Array.isArray(parsedCart) ? parsedCart : [];
  } catch (error) {
    console.error('Failed to load cart from storage:', error);
    return [];
  }
};

// Safely save cart data to LocalStorage
const saveCartToStorage = (cart) => {
  try {
    if (typeof window === 'undefined') return;

    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify(cart)
    );
  } catch (error) {
    console.error('Failed to save cart to storage:', error);
  }
};

// Unit conversion: 1 mon = 40 kg
const getUnitMultiplier = (selectedUnit, originalUnit) => {
  if (selectedUnit === 'mon' && originalUnit === 'kg') {
    return 40;
  }

  return 1;
};

// Calculate maximum available quantity
const getMaxQuantity = (stockQuantity, multiplier = 1) => {
  if (
    stockQuantity === null ||
    stockQuantity === undefined ||
    stockQuantity === ''
  ) {
    return null;
  }

  const stock = Number(stockQuantity);

  if (
    !Number.isFinite(stock) ||
    !Number.isFinite(multiplier) ||
    multiplier <= 0
  ) {
    return null;
  }

  return Math.max(0, stock / multiplier);
};

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState(loadCartFromStorage);

  // Keep an immediate reference to the latest cart.
  // This prevents multiple rapid additions from using stale state.
  const cartRef = useRef(cart);

  // Update both the ref and React state together.
  const commitCart = (nextCart) => {
    cartRef.current = nextCart;
    setCart(nextCart);
  };

  // Save cart whenever it changes.
  useEffect(() => {
    saveCartToStorage(cart);
  }, [cart]);

  // Add item to cart.
  // Returns true when successful, false when rejected.
  const addToCart = (product, quantity = 1, unit = null) => {
    if (
      !product ||
      product.id === undefined ||
      product.id === null
    ) {
      return false;
    }

    const requestedQuantity = Number(quantity);

    if (
      !Number.isFinite(requestedQuantity) ||
      requestedQuantity <= 0
    ) {
      return false;
    }

    const selectedUnit = unit || product.unit || 'kg';

    const multiplier = getUnitMultiplier(
      selectedUnit,
      product.unit
    );

    const basePrice = Number(
      product.current_dynamic_price_bdt ??
      product.base_price_bdt
    );

    if (!Number.isFinite(basePrice) || basePrice < 0) {
      console.error('Invalid product price:', product.id);
      return false;
    }

    const effectiveUnitPrice = basePrice * multiplier;

    const maxQuantity = getMaxQuantity(
      product.stock_quantity,
      multiplier
    );

    // Reject requests exceeding available stock.
    if (
      maxQuantity !== null &&
      requestedQuantity > maxQuantity
    ) {
      return false;
    }

    const currentCart = cartRef.current;

    const existingIndex = currentCart.findIndex(
      (item) =>
        item.id === product.id &&
        item.selectedUnit === selectedUnit
    );

    let nextCart;

    if (existingIndex > -1) {
      const existingItem = currentCart[existingIndex];

      const updatedQuantity =
        Number(existingItem.quantity) + requestedQuantity;

      const existingMaxQuantity = getMaxQuantity(
        product.stock_quantity ?? existingItem.stock_quantity,
        multiplier
      );

      // Check combined quantity, not just the new quantity.
      if (
        existingMaxQuantity !== null &&
        updatedQuantity > existingMaxQuantity
      ) {
        return false;
      }

      nextCart = currentCart.map((item, index) =>
        index === existingIndex
          ? {
              ...item,
              quantity: updatedQuantity,
              stock_quantity:
                product.stock_quantity ?? item.stock_quantity
            }
          : item
      );
    } else {
      nextCart = [
        ...currentCart,
        {
          id: product.id,
          seller_id: product.seller_id,
          title: product.title,
          title_bn: product.title_bn,
          image_url: product.image_url,
          unit: product.unit,
          selectedUnit,
          unitPrice: effectiveUnitPrice,
          basePrice: product.base_price_bdt,
          farm_name: product.farm_name,
          farm_district: product.farm_district,
          stock_quantity: product.stock_quantity ?? null,
          quantity: requestedQuantity
        }
      ];
    }

    commitCart(nextCart);

    return true;
  };

  // Update cart item quantity.
  const updateQuantity = (
    productId,
    selectedUnit,
    quantity
  ) => {
    const requestedQuantity = Number(quantity);

    // Remove item when quantity becomes zero or negative.
    if (
      Number.isFinite(requestedQuantity) &&
      requestedQuantity <= 0
    ) {
      removeFromCart(productId, selectedUnit);
      return;
    }

    // Reject invalid quantities.
    if (!Number.isFinite(requestedQuantity)) {
      return;
    }

    const currentCart = cartRef.current;

    const nextCart = currentCart.map((item) => {
      if (
        item.id !== productId ||
        item.selectedUnit !== selectedUnit
      ) {
        return item;
      }

      const multiplier = getUnitMultiplier(
        item.selectedUnit,
        item.unit
      );

      const maxQuantity = getMaxQuantity(
        item.stock_quantity,
        multiplier
      );

      // Prevent quantity from exceeding available stock.
      if (
        maxQuantity !== null &&
        requestedQuantity > maxQuantity
      ) {
        return item;
      }

      return {
        ...item,
        quantity: requestedQuantity
      };
    });

    commitCart(nextCart);
  };

  // Remove item from cart.
  const removeFromCart = (productId, selectedUnit) => {
    const nextCart = cartRef.current.filter(
      (item) =>
        !(
          item.id === productId &&
          item.selectedUnit === selectedUnit
        )
    );

    commitCart(nextCart);
  };

  // Clear entire cart.
  const clearCart = () => {
    commitCart([]);
  };

  // Calculate total number of items.
  const totalItemsCount = cart.reduce(
    (sum, item) => {
      const quantity = Number(item.quantity);

      return sum + (
        Number.isFinite(quantity) && quantity > 0
          ? quantity
          : 0
      );
    },
    0
  );

  // Calculate cart subtotal.
  const subtotal = cart.reduce(
    (sum, item) => {
      const price = Number(item.unitPrice);
      const quantity = Number(item.quantity);

      if (
        !Number.isFinite(price) ||
        !Number.isFinite(quantity) ||
        price < 0 ||
        quantity <= 0
      ) {
        return sum;
      }

      return sum + price * quantity;
    },
    0
  );

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        totalItemsCount,
        subtotal
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error(
      'useCart must be used within a CartProvider'
    );
  }

  return context;
};
