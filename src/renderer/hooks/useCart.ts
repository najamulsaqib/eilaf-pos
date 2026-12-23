import { useState, useEffect } from 'react';
import { cartApi } from '@services/db';

/** The current cart, kept in the database so it survives page changes. */
export function useCart() {
  const [cart, setCart] = useState<ICartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discount, setDiscount] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    cartApi
      .get()
      .then((saved) => {
        if (saved) {
          setCart(saved.items);
          setCustomerName(saved.customerName);
          setCustomerPhone(saved.customerPhone ?? '');
          setDiscount(saved.discount);
        }
        return setLoaded(true);
      })
      // eslint-disable-next-line no-console
      .catch((err) => console.error('Error loading cart:', err));
  }, []);

  useEffect(() => {
    // Saving before the load finishes would overwrite the stored cart
    if (!loaded) return;
    cartApi
      .save({ items: cart, customerName, customerPhone, discount })
      // eslint-disable-next-line no-console
      .catch((err) => console.error('Error saving cart:', err));
  }, [loaded, cart, customerName, customerPhone, discount]);

  return {
    cart,
    setCart,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,
    discount,
    setDiscount,
  };
}
