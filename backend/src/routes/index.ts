import { Router } from 'express';
import { authRouter } from './auth.routes';
import { categoryRouter } from './category.routes';
import { exchangeRateRouter } from './exchangeRate.routes';
import { healthRouter } from './health.routes';
import { inventoryRouter } from './inventory.routes';
import { paymentMethodRouter } from './paymentMethod.routes';
import { productRouter } from './product.routes';
import { reportRouter } from './report.routes';
import { saleRouter } from './sale.routes';
import { userRouter } from './user.routes';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/exchange-rates', exchangeRateRouter);
apiRouter.use('/categories', categoryRouter);
apiRouter.use('/payment-methods', paymentMethodRouter);
apiRouter.use('/products', productRouter);
apiRouter.use('/inventory', inventoryRouter);
apiRouter.use('/sales', saleRouter);
apiRouter.use('/reports', reportRouter);
