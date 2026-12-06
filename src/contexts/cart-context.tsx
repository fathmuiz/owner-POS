import { createContext, useContext, useMemo, useState, type PropsWithChildren } from 'react';
import { allProducts, type PosProduct } from '@/data/pos-products';

export type CartState = Record<string, number>;

type CartContextValue = {
  cart: CartState;
  cartProducts: PosProduct[];
  itemCount: number;
  total: number;
  addProduct: (product: PosProduct) => boolean;
  changeQuantity: (product: PosProduct, difference: number) => boolean;
  removeProduct: (productId: string) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: PropsWithChildren) {
  const [cart, setCart] = useState<CartState>({});

  const cartProducts = useMemo(
    () => allProducts.filter((product) => (cart[product.id] ?? 0) > 0),
    [cart],
  );
  const itemCount = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  const total = cartProducts.reduce(
    (sum, product) => sum + product.price * (cart[product.id] ?? 0),
    0,
  );

  const changeQuantity = (product: PosProduct, difference: number) => {
    const nextQuantity = (cart[product.id] ?? 0) + difference;
    if (nextQuantity > product.stock) return false;

    setCart((current) => {
      const safeNextQuantity = (current[product.id] ?? 0) + difference;
      if (safeNextQuantity > product.stock) return current;
      if (safeNextQuantity <= 0) {
        const nextCart = { ...current };
        delete nextCart[product.id];
        return nextCart;
      }
      return { ...current, [product.id]: safeNextQuantity };
    });

    return true;
  };

  const addProduct = (product: PosProduct) => changeQuantity(product, 1);

  const removeProduct = (productId: string) => {
    setCart((current) => {
      const nextCart = { ...current };
      delete nextCart[productId];
      return nextCart;
    });
  };

  const clearCart = () => setCart({});

  const value = useMemo(
    () => ({ cart, cartProducts, itemCount, total, addProduct, changeQuantity, removeProduct, clearCart }),
    [cart, cartProducts, itemCount, total, addProduct, changeQuantity, removeProduct, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart harus digunakan di dalam CartProvider.');
  return context;
}
