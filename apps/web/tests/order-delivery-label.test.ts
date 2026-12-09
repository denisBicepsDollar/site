import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getOrderDeliveryTitle} from '../src/entities/order/config/shipping-methods';
const base = {deliveryMethod: 'delivery', deliveryCompany: 'russian_post', deliveryType: 'pickup_post_office', pochtaTariffName: null, cdekTariffName: null};
test('order confirmation displays Russian delivery types and tariff names', () => {
  assert.equal(getOrderDeliveryTitle({...base, deliveryMethod: 'pickup'}), 'Самовывоз');
  assert.equal(getOrderDeliveryTitle({...base, pochtaTariffName: 'Обычная посылка'}), 'Почта России · В отделение · Обычная посылка');
  assert.equal(getOrderDeliveryTitle({...base, deliveryType: 'courier', pochtaTariffName: 'EMS'}), 'Почта России · Курьером до двери · EMS');
  assert.equal(getOrderDeliveryTitle({...base, deliveryCompany: 'cdek', deliveryType: 'cdek', cdekTariffName: 'cdek'}), 'СДЭК');
  assert.equal(getOrderDeliveryTitle({...base, deliveryCompany: null, deliveryType: null}), 'Доставка');
});
