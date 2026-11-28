import { paymentMethodRepository } from '../repositories/paymentMethod.repository';
import { PaymentMethodRecord } from '../types/domain';

export const paymentMethodService = {
  async listActiveMethods(): Promise<PaymentMethodRecord[]> {
    return paymentMethodRepository.findAllActive();
  },
};
