import {test, beforeEach, after} from 'node:test';
import assert from 'node:assert/strict';
import {useCartStore} from '../src/entities/cart/model/cart-store';

const originalFetch = globalThis.fetch;
const data = new Map<string, string>();
const storage = {
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (key: string, value: string) => data.set(key, value),
  removeItem: (key: string) => data.delete(key),
};
(globalThis as any).window = {localStorage: storage, addEventListener: () => {}};

beforeEach(() => {
  useCartStore.getState().clearCart();
  data.clear();
  useCartStore.setState({hasInitialized: false});
});
after(() => { globalThis.fetch = originalFetch; delete (globalThis as any).window; });

const row = (id: string, stock: number) => ({id, variantId: id, productId: 'p', productName: 'Ирис', name: 'D7', stock, price: 100});

test('cart enforces stock, persists and removes items', async () => {
  globalThis.fetch = async () => Response.json([row('v1', 3)]);
  const cart = useCartStore.getState();
  assert.deepEqual(cart.addToCart({variantId: ' v1 ', stock: 3, quantity: 5}), {added: 3, totalInCart: 3, reachedLimit: true, outOfStock: false});
  await cart.fetchCartProducts();
  assert.equal(cart.addToCart({variantId: 'v1', stock: 3}).added, 0);
  assert.equal(cart.addToCart({variantId: 'v2', stock: 0}).outOfStock, true);
  cart.changeQuantity('v1', 2, 3);
  assert.deepEqual(JSON.parse(data.get('cart')!), [{variantId: 'v1', cartQuantity: 2}]);
  cart.changeQuantity('v1', 0, 3);
  assert.equal(data.has('cart'), false);
});

test('cart reconciles stock, missing and unavailable products with server', async () => {
  data.set('cart', JSON.stringify([{variantId: 'v1', cartQuantity: 5}, {variantId: 'v2', cartQuantity: 1}, {variantId: 'gone', cartQuantity: 1}]));
  globalThis.fetch = async () => Response.json([row('v1', 2), row('v2', 0)]);
  const cart = useCartStore.getState();
  cart.initCart();
  await cart.fetchCartProducts();
  const state = useCartStore.getState();
  assert.deepEqual(state.cartStorage, [{variantId: 'v1', cartQuantity: 2}, {variantId: 'v2', cartQuantity: 1}]);
  assert.equal(state.cartItems[1].isOutOfStock, true);
  assert.equal(state.cartNotices.length, 3);
  state.removeUnavailableItems();
  assert.deepEqual(useCartStore.getState().cartStorage, [{variantId: 'v1', cartQuantity: 2}]);
});

test('clearing the cart ignores an older in-flight server response', async () => {
  let resolve!: (response: Response) => void;
  globalThis.fetch = () => new Promise<Response>((done) => { resolve = done; });
  const cart = useCartStore.getState();
  cart.addToCart({variantId: 'v1', stock: 3});
  const pending = cart.fetchCartProducts();
  cart.clearCart();
  resolve(Response.json([row('v1', 3)]));
  await pending;
  assert.deepEqual(useCartStore.getState().cartItems, []);
  assert.deepEqual(useCartStore.getState().cartStorage, []);
});
