import { BadRequestException, Logger } from '@nestjs/common';
import { Order } from '../../model/Order.model';
import { OrderService } from './order.service';

const a = 'https://example.com/a.jpg';
const b = 'https://example.com/b.jpg';
const c = 'https://example.com/c.jpg';

describe('Order photos', () => {
  const create = jest.fn();
  const update = jest.fn();
  const findByPk = jest.fn();
  const service = new OrderService({ create, findByPk } as unknown as typeof Order);
  beforeEach(() => jest.clearAllMocks());

  it.each([[a], [a,b], [a,b,c]].map(urls => ({ urls })))('stores $urls in order', async ({ urls }) => {
    await service.createOrder({ message: 'wash', photo_urls: urls }, 1, '123');
    expect(create).toHaveBeenCalledWith({
      message: 'wash', user_id: 1, phone: '123', url_photo: a, photo_urls: urls,
    });
  });

  it('reads legacy orders with and without a photo', async () => {
    for (const url_photo of [a, null]) {
      const order = { id: 1, url_photo, photo_urls: null };
      findByPk.mockResolvedValueOnce(order);
      await expect(service.getOrderId(1)).resolves.toEqual(order);
    }
  });

  it('accepts a legacy photo', async () => {
    await service.createOrder({ message: 'wash', url_photo: a }, 1, '123');
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ photo_urls: [a] }));
  });

  it.each([{}, {photo_urls: []}, {photo_urls: [a,b,c,a]}, {photo_urls: ['bad']},
    {photo_urls: [a], url_photo: b}, {photo_urls: null}, {photo_urls: a}])('rejects %j', async body => {
    await expect(service.createOrder({message: 'wash', ...body} as Parameters<OrderService['createOrder']>[0], 1, '123'))
      .rejects.toThrow(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  it('preserves other photos on legacy updates and rejects excess photos', async () => {
    findByPk.mockResolvedValue({ update, photo_urls: [a,b] });
    await service.patchOrderId({ url_photo: c }, 1);
    expect(update).toHaveBeenCalledWith({ url_photo: c, photo_urls: [c,b] });
    await expect(service.patchOrderId({ photo_urls: [a,b,c,a] }, 1)).rejects.toThrow(BadRequestException);
    expect(update).toHaveBeenCalledTimes(1);
  });
});

describe('Order creation diagnostics', () => {
  const previousEnv = process.env.NODE_ENV;
  const create = jest.fn();
  const service = new OrderService({ create } as unknown as typeof Order);
  const submit = () => service.createOrder({ message: 'wash', url_photo: a }, 1, '123');

  afterEach(() => {
    if (previousEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnv;
    jest.restoreAllMocks();
  });

  it('logs the PostgreSQL cause only in development and keeps the HTTP response stable', async () => {
    process.env.NODE_ENV = 'development';
    const log = jest.spyOn(Logger, 'error').mockImplementation(() => {});
    create.mockRejectedValueOnce(Object.assign(new Error('wrapper'), {
      original: {code: '42703', message: 'column "photo_urls" of relation "orders" does not exist'},
      sql: 'private SQL', parameters: ['private value'],
    }));
    await expect(submit()).rejects.toMatchObject({status: 500, message: 'Failed to create order'});
    expect(log).toHaveBeenCalledWith(
      '[ORDER-01] createOrder · Error · 42703 · column "photo_urls" of relation "orders" does not exist',
      'OrderService',
    );
  });

  it('omits credentials from development logs', async () => {
    process.env.NODE_ENV = 'development';
    const log = jest.spyOn(Logger, 'error').mockImplementation(() => {});
    create.mockRejectedValueOnce(new Error('Authorization: Bearer dummy-value'));
    await expect(submit()).rejects.toThrow('Failed to create order');
    expect(log).toHaveBeenCalledWith(expect.stringContaining('[details omitted]'), 'OrderService');
    expect(JSON.stringify(log.mock.calls)).not.toContain('dummy-value');
  });

  it('does not emit diagnostic logs in production', async () => {
    process.env.NODE_ENV = 'production';
    const log = jest.spyOn(Logger, 'error').mockImplementation(() => {});
    create.mockRejectedValueOnce(new Error('db failure'));
    await expect(submit()).rejects.toThrow('Failed to create order');
    expect(log).not.toHaveBeenCalled();
  });

  it('preserves HTTP exceptions', async () => {
    const failure = new BadRequestException('Invalid order');
    create.mockRejectedValueOnce(failure);
    await expect(submit()).rejects.toBe(failure);
  });
});
