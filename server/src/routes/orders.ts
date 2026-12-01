import { Router } from 'express';
import type { CreateOrderRequest } from '../../../shared/types';
import { requireTurnstile } from '../middleware/turnstile';
import { createOrderSchema, validateBody } from '../middleware/validate';
import { InventoryError } from '../services/inventoryService';
import { createDirectOrder } from '../services/orderService';
import { sendError, sendSuccess } from '../utils/apiResponse';

const router = Router();

router.post('/', requireTurnstile('checkout'), validateBody(createOrderSchema), async (req, res) => {
  try {
    const body = req.body as CreateOrderRequest;
    const order = await createDirectOrder(body);
    sendSuccess(res, order, 'Order placed successfully', 201);
  } catch (err) {
    if (err instanceof InventoryError) {
      sendError(res, err.message, err.statusCode);
      return;
    }
    sendError(res, err instanceof Error ? err.message : 'Failed to place order', 500);
  }
});

export default router;
