import {
  BadRequestException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { isURL } from 'class-validator';
import { Order } from '../../model/Order.model';
import { CreateOrderDTO, PatchOrderDTO } from './dto';

function orderPhotos(dto: PatchOrderDTO, existing?: Order) {
  const { photo_urls, url_photo } = dto;
  if (existing && photo_urls === undefined && url_photo === undefined) {
    return {};
  }

  // A legacy client can replace the cover without losing the other photos.
  const urls = photo_urls === undefined
    ? [url_photo, ...(existing?.photo_urls?.slice(1) ?? [])]
    : photo_urls;

  if (
    !Array.isArray(urls) || urls.length < 1 || urls.length > 3 ||
    (url_photo !== undefined && url_photo !== urls[0]) ||
    !urls.every((url): url is string =>
      typeof url === 'string' &&
      isURL(url, { protocols: ['http', 'https'], require_protocol: true })
    ) ||
    urls[0].length > 255
  ) {
    throw new BadRequestException('Provide 1–3 valid photo URLs with a matching cover (max 255 characters).');
  }
  return { photo_urls: urls, url_photo: urls[0] };
}

function logCreateFailure(error: unknown) {
  if (process.env.NODE_ENV !== 'development') return;

  // Sequelize can attach SQL, bound values and connection details to the error.
  const failure = error as {
    original?: { code?: unknown; message?: unknown };
    parent?: { code?: unknown; message?: unknown };
    code?: unknown;
    message?: unknown;
  } | null;
  const cause = failure?.original ?? failure?.parent ?? failure;
  const code = cause?.code;
  const name = error instanceof Error ? error.name : 'Error';
  const message = cause?.message;
  const safeMessage =
    typeof message === 'string' &&
    !/authorization|bearer|basic\s|token|password|secret|api[_ -]?key|signature|cookie|:\/\/|[\w-]{24,}|eyJ[\w-]+\.|@|\d{9,}|\b(?:INSERT INTO|SELECT|UPDATE|DELETE FROM)\b/i.test(message)
      ? message.replace(/'[^']*'/g, "'[omitted]'").split('\n')[0].slice(0, 300)
      : '[details omitted]';

  Logger.error(
    [
      '[ORDER-01] createOrder',
      /^(?:Sequelize[A-Za-z]+|Type)?Error$/.test(name) ? name : 'Error',
      typeof code === 'string' && /^[A-Z0-9]{5,16}$/.test(code) ? code : '',
      safeMessage,
    ].filter(Boolean).join(' · '),
    OrderService.name,
  );
}

@Injectable()
export class OrderService {
  constructor(
    @InjectModel(Order) private readonly orderRepository: typeof Order,
  ) {}

  async createOrder(dto: CreateOrderDTO, id: number, phone: string) {
    const photos = orderPhotos(dto);
    try {
      return await this.orderRepository.create({
        message: dto.message,
        ...photos,
        phone: phone,
        user_id: id,
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      logCreateFailure(error);
      throw new InternalServerErrorException('Failed to create order');
    }
  }

  async getOrderId(id: number) {
   try {
     const order = await this.orderRepository.findByPk(id);

     if (!order) {
       throw new NotFoundException(`Order with id ${id} not found`);
     }

     return order;
   } catch (error) {
     if (error instanceof HttpException) {
       throw error;
     }
     throw new InternalServerErrorException('Failed to get order');
   }
  }

  async patchOrderId(dto: PatchOrderDTO, id: number) {
   try {
     const order = await this.orderRepository.findByPk(id);

     if (!order) {
       throw new NotFoundException(`Order with id ${id} not found`);
     }

     return await order.update({
       ...(dto.message !== undefined ? { message: dto.message } : {}),
       ...orderPhotos(dto, order),
     });
   }
   catch (error){
     if (error instanceof HttpException) {
       throw error;
     }

     throw new InternalServerErrorException('Failed to update order');
   }
  }

  async getOrdes(user: { id: number; role: string }) {
    try {
      if (user.role === 'ADMIN') {
        return await this.orderRepository.findAll({
          attributes: ['id', 'phone', 'message', 'url_photo', 'photo_urls'],
          include: [
            {
              association: 'user',
              attributes: ['id', 'name'],
            },
          ],
        });
      }

      return await this.orderRepository.findAll({
        where: {
          user_id: user.id,
        },
        attributes: ['id', 'phone', 'message', 'url_photo', 'photo_urls'],
        include: [
          {
            association: 'user',
            attributes: ['id', 'name'],
          },
        ],
      });
    }
    catch (error){
      if (error instanceof HttpException) {
        throw error;
      }

      throw new InternalServerErrorException('Failed to get orders');
    }
  }

  async deleteOrder(id: number) {
    try {
      const order = await this.orderRepository.findByPk(id);

      if (!order) {
        throw new NotFoundException(`Order with id ${id} not found`);
      }

      await order.destroy();

      return {
        message: 'Order deleted successfully',
        id: order.id,
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      throw new InternalServerErrorException('Failed to delete order');
    }
  }
}
