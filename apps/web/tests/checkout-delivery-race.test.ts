import {test, after} from 'node:test';
import assert from 'node:assert/strict';
import {useOrderStore} from '../src/entities/order/model/order-store';

const originalFetch = globalThis.fetch;
after(() => {globalThis.fetch = originalFetch;});

test('an older office calculation cannot overwrite a newer EMS choice', async () => {
  const pending: Array<(response: Response) => void> = [];
  globalThis.fetch = () => new Promise<Response>(resolve => pending.push(resolve));
  const state = useOrderStore.getState();
  useOrderStore.setState({shippingAddress: {...state.shippingAddress, postalCode: '123592'}});
  state.setSelectedShippingPath(['delivery', 'russian_post', 'pickup_post_office']);
  const office = useOrderStore.getState().calculateDelivery({onlyType: 'pickup_post_office'});
  state.setSelectedShippingPath(['delivery', 'russian_post', 'courier']);
  const courier = useOrderStore.getState().calculateDelivery({onlyType: 'courier'});
  const response = () => Response.json({tariffs: [
    {object: '4030', label: 'Обычная посылка', price: 426},
    {object: '7030', label: 'EMS', price: 800},
  ]});
  pending[1](response()); await courier;
  assert.equal(useOrderStore.getState().deliveryMeta.tariffId, '7030');
  pending[0](Response.json({message: 'Ошибка устаревшего запроса'}, {status: 500})); await office;
  assert.equal(useOrderStore.getState().deliveryMeta.tariffId, '7030');
  assert.equal(useOrderStore.getState().deliveryCalculation.status, 'ready');
});
