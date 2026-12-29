import { createContext, useCallback, useContext, useMemo, useState, type PropsWithChildren } from 'react';
import { allProducts, type PosProduct } from '@/data/pos-products';

export type CartState = Record<string, number>;

type CartContextValue = {
  cart: CartState;
  cartProducts: PosProduct[];
  catalogProducts: PosProduct[];
  registerProducts: (products: PosProduct[]) => void;
  replaceCatalogProducts: (products: PosProduct[]) => void;
  removeCatalogProduct: (productId: string) => void;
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
  const [catalogProducts, setCatalogProducts] = useState(allProducts);

  const registerProducts = useCallback((products: PosProduct[]) => {
    setCatalogProducts((currentProducts) => {
      const productsById = new Map(currentProducts.map((product) => [product.id, product]));
      products.forEach((product) => productsById.set(product.id, product));
      return [...productsById.values()];
    });
  }, []);
  const replaceCatalogProducts = useCallback((products: PosProduct[]) => {
    setCatalogProducts(products);
  }, []);
  const removeCatalogProduct = useCallback((productId: string) => {
    setCatalogProducts((currentProducts) => currentProducts.filter((product) => product.id !== productId));
    setCart((currentCart) => {
      if (!(productId in currentCart)) return currentCart;
      const nextCart = { ...currentCart };
      delete nextCart[productId];
      return nextCart;
    });
  }, []);

  const cartProducts = useMemo(
    () => catalogProducts.filter((product) => (cart[product.id] ?? 0) > 0),
    [cart, catalogProducts],
  );
  const itemCount = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  const total = cartProducts.reduce(
    (sum, product) => sum + product.price * (cart[product.id] ?? 0),
    0,
  );

  const changeQuantity = useCallback((product: PosProduct, difference: number) => {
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
  }, [cart]);

  const addProduct = useCallback(
    (product: PosProduct) => changeQuantity(product, 1),
    [changeQuantity],
  );

  const removeProduct = useCallback((productId: string) => {
    setCart((current) => {
      const nextCart = { ...current };
      delete nextCart[productId];
      return nextCart;
    });
  }, []);

  const clearCart = useCallback(() => setCart({}), []);

  const value = useMemo(
    () => ({
      cart,
      cartProducts,
      catalogProducts,
      registerProducts,
      replaceCatalogProducts,
      removeCatalogProduct,
      itemCount,
      total,
      addProduct,
      changeQuantity,
      removeProduct,
      clearCart,
    }),
    [cart, cartProducts, catalogProducts, registerProducts, replaceCatalogProducts, removeCatalogProduct, itemCount, total, addProduct, changeQuantity, removeProduct, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart harus digunakan di dalam CartProvider.');
  return context;
}
