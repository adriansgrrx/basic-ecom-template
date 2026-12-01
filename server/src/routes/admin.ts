import bcrypt from 'bcryptjs';
import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { env } from '../config/env';
import {
  ADMIN_COOKIE_NAME,
  type AuthenticatedRequest,
  requireAdminAuth,
  signAdminToken,
} from '../middleware/auth';
import { requireTurnstile } from '../middleware/turnstile';
import {
  createPhysicalOrderSchema,
  loginSchema,
  updateOrderStatusSchema,
  validateBody,
} from '../middleware/validate';
import { AdminUserModel } from '../models/AdminUser';
import { OrderModel } from '../models/Order';
import { ProductModel } from '../models/Product';
import {
  DEFAULT_MAX_UPLOAD_MB,
  getUploadProviderStatus,
  HERO_MAX_UPLOAD_MB,
  uploadImageBuffer,
} from '../services/cloudinaryService';
import { getEmailProviderStatus, sendEmail } from '../services/emailService';
import { InventoryError } from '../services/inventoryService';
import { createPhysicalOrder, transitionOrderStatus } from '../services/orderService';
import { sendError, sendSuccess } from '../utils/apiResponse';

const router = Router();

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

function createImageUploader(maxSizeMb: number) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxSizeMb * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
        cb(new Error('Only JPG, PNG, WebP, and AVIF images are allowed'));
        return;
      }
      cb(null, true);
    },
  });
}

const upload = createImageUploader(DEFAULT_MAX_UPLOAD_MB);
const heroUpload = createImageUploader(HERO_MAX_UPLOAD_MB);

function handleMulterUpload(
  middleware: ReturnType<typeof upload.single> | ReturnType<typeof upload.array>,
  maxSizeMb = DEFAULT_MAX_UPLOAD_MB
) {
  return (req: Request, res: Response, next: NextFunction) => {
    middleware(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          sendError(res, `Image file must be ${maxSizeMb} MB or smaller`, 400);
          return;
        }
        sendError(res, err.message, 400);
        return;
      }
      if (err instanceof Error) {
        sendError(res, err.message, 400);
        return;
      }
      next();
    });
  };
}

function handleSingleImageUpload(req: Request, res: Response, next: NextFunction) {
  const isHero =
    typeof req.query.folder === 'string' && req.query.folder.trim().toLowerCase() === 'hero';
  const middleware = isHero
    ? handleMulterUpload(heroUpload.single('image'), HERO_MAX_UPLOAD_MB)
    : handleMulterUpload(upload.single('image'), DEFAULT_MAX_UPLOAD_MB);
  middleware(req, res, next);
}

router.post('/login', requireTurnstile('admin-login'), validateBody(loginSchema), async (req, res) => {
  try {
    const { email, password } = req.body as { email: string; password: string };
    const admin = await AdminUserModel.findOne({ email: email.toLowerCase() });
    if (!admin) {
      sendError(res, 'Invalid email or password', 401);
      return;
    }

    const isMatch = await bcrypt.compare(password, admin.passwordHash);
    if (!isMatch) {
      sendError(res, 'Invalid email or password', 401);
      return;
    }

    const token = signAdminToken({
      userId: admin._id.toString(),
      email: admin.email,
      role: admin.role,
    });

    res.cookie(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.nodeEnv === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    sendSuccess(res, { email: admin.email, role: admin.role }, 'Logged in');
  } catch (err) {
    sendError(res, err instanceof Error ? err.message : 'Login failed', 500);
  }
});

router.post('/logout', (_req, res) => {
  res.clearCookie(ADMIN_COOKIE_NAME);
  sendSuccess(res, { loggedOut: true });
});

router.get('/me', requireAdminAuth, (req: AuthenticatedRequest, res) => {
  sendSuccess(res, req.admin);
});

router.get('/orders', requireAdminAuth, async (req, res) => {
  try {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const channelFilter = typeof req.query.channel === 'string' ? req.query.channel.trim() : '';
    const filter: Record<string, unknown> = {};
    if (statusFilter && statusFilter !== 'ALL') {
      filter.status = statusFilter;
    }
    if (channelFilter === 'PHYSICAL') {
      filter.orderChannel = 'PHYSICAL';
    } else if (channelFilter === 'ONLINE') {
      filter.$or = [{ orderChannel: 'ONLINE' }, { orderChannel: { $exists: false } }];
    }
    const orders = await OrderModel.find(filter).sort({ createdAt: -1 });
    sendSuccess(
      res,
      orders.map((o) => o.toDTO())
    );
  } catch (err) {
    sendError(res, err instanceof Error ? err.message : 'Failed to fetch orders', 500);
  }
});

router.post(
  '/orders/physical',
  requireAdminAuth,
  validateBody(createPhysicalOrderSchema),
  async (req, res) => {
    try {
      const order = await createPhysicalOrder(req.body);
      sendSuccess(res, order, 'Physical order recorded', 201);
    } catch (err) {
      if (err instanceof InventoryError) {
        sendError(res, err.message, err.statusCode);
        return;
      }
      sendError(res, err instanceof Error ? err.message : 'Failed to record physical order', 500);
    }
  }
);

router.patch(
  '/orders/:id/status',
  requireAdminAuth,
  validateBody(updateOrderStatusSchema),
  async (req, res) => {
    try {
      const orderId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { status, note } = req.body as { status: Parameters<typeof transitionOrderStatus>[1]; note?: string };
      const updated = await transitionOrderStatus(orderId, status, note);
      sendSuccess(res, updated, `Order status updated to ${status}`);
    } catch (err) {
      if (err instanceof InventoryError) {
        sendError(res, err.message, err.statusCode);
        return;
      }
      sendError(res, err instanceof Error ? err.message : 'Failed to update order status', 500);
    }
  }
);

router.get('/products', requireAdminAuth, async (_req, res) => {
  try {
    const products = await ProductModel.find().sort({ createdAt: -1 });
    sendSuccess(
      res,
      products.map((p) => p.toDTO())
    );
  } catch (err) {
    sendError(res, err instanceof Error ? err.message : 'Failed to fetch admin products', 500);
  }
});

router.get('/upload/status', requireAdminAuth, (_req, res) => {
  sendSuccess(res, getUploadProviderStatus());
});

router.post(
  '/upload',
  requireAdminAuth,
  handleSingleImageUpload,
  async (req, res) => {
    try {
      const status = getUploadProviderStatus();
      if (status.provider === 'unconfigured') {
        sendError(res, 'Cloudinary is not configured on the server', 400);
        return;
      }
      if (!req.file) {
        sendError(res, 'Image file is required', 400);
        return;
      }
      const folder =
        typeof req.query.folder === 'string'
          ? req.query.folder
          : typeof (req.body as { folder?: unknown })?.folder === 'string'
            ? (req.body as { folder: string }).folder
            : 'storefront';

      const result = await uploadImageBuffer(req.file.buffer, {
        folder,
        mimeType: req.file.mimetype,
      });
      sendSuccess(res, result, 'Image uploaded');
    } catch (err) {
      sendError(res, err instanceof Error ? err.message : 'Upload failed', 500);
    }
  }
);

router.post(
  '/upload-many',
  requireAdminAuth,
  handleMulterUpload(upload.array('images', 8)),
  async (req, res) => {
    try {
      const status = getUploadProviderStatus();
      if (status.provider === 'unconfigured') {
        sendError(res, 'Cloudinary is not configured on the server', 400);
        return;
      }
      const files = Array.isArray(req.files) ? req.files : [];
      if (files.length === 0) {
        sendError(res, 'At least one image file is required', 400);
        return;
      }
      const folder =
        typeof req.query.folder === 'string'
          ? req.query.folder
          : typeof (req.body as { folder?: unknown })?.folder === 'string'
            ? (req.body as { folder: string }).folder
            : 'products';

      const uploaded = await Promise.all(
        files.map((file) =>
          uploadImageBuffer(file.buffer, {
            folder,
            mimeType: file.mimetype,
          })
        )
      );

      sendSuccess(
        res,
        {
          urls: uploaded.map((item) => item.url),
          provider: uploaded[0]?.provider ?? status.provider,
        },
        `${uploaded.length} image(s) uploaded`
      );
    } catch (err) {
      sendError(res, err instanceof Error ? err.message : 'Upload failed', 500);
    }
  }
);

router.get('/email/status', requireAdminAuth, (_req, res) => {
  sendSuccess(res, getEmailProviderStatus());
});

router.post('/email/test', requireAdminAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const status = getEmailProviderStatus();
    const to =
      typeof (req.body as { to?: unknown })?.to === 'string' &&
      (req.body as { to: string }).to.trim()
        ? (req.body as { to: string }).to.trim()
        : status.merchantRecipient || req.admin?.email || '';

    if (!to) {
      sendError(res, 'No recipient email configured', 400);
      return;
    }

    const result = await sendEmail({
      to,
      subject: 'Test Email — Storefront Notifications Ready',
      html: '<p>Your storefront Resend email notifications are working properly.</p>',
      text: 'Your storefront Resend email notifications are working properly.',
    });

    sendSuccess(res, { ...result, to }, `Test email sent via ${result.provider}`);
  } catch (err) {
    sendError(res, err instanceof Error ? err.message : 'Test email failed', 500);
  }
});

export default router;
