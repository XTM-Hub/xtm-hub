import { withTransaction } from '../../context/database.context';
import {
  SubscriptionId,
  SubscriptionMutator,
} from '../../model/kanel/public/Subscription';
import User from '../../model/kanel/public/User';
import UserService, {
  UserServiceId,
} from '../../model/kanel/public/UserService';
import { ErrorCode } from '../../utils/error/error.code';
import { isValidEmail } from '../../utils/verify-email.util';
import { UserServiceCapabilityHelper } from '../security-management/user-service-capability/user-service-capability.helper';
import { SubscriptionDomain } from '../subscription/subscription.domain';
import { UserServiceDomain } from './user-service.domain';

export const UserServiceApp = {
  addUserService: async (
    user: User,
    subscriptionId: SubscriptionId,
    emails: string[],
    capabilities: string[]
  ): Promise<UserService[]> => {
    if (emails.some((email) => email === user.email)) {
      throw new Error(ErrorCode.CantSubscribeYourself);
    }
    // The whole request is refused before any account is created: an address is attached to the organization its
    // domain names, so a malformed one must never reach the lookup
    if (!emails.every(isValidEmail)) {
      throw new Error(ErrorCode.InvalidEmail);
    }
    const [subscription] =
      await SubscriptionDomain.loadSubscriptionWithOrganizationAndCapabilitiesBy(
        {
          'Subscription.id': subscriptionId,
        } as SubscriptionMutator
      );
    if (!subscription) {
      throw new Error(ErrorCode.SubscriptionNotFound);
    }

    return UserServiceDomain.addServiceToUsers(
      subscription,
      emails,
      capabilities
    );
  },

  deleteUserServices: async (userServiceIds: UserServiceId[]) => {
    if (userServiceIds.length === 0) {
      return [];
    }
    return UserServiceDomain.deleteUserServices(userServiceIds);
  },
  editUserService: async (
    userServiceId: UserServiceId,
    capabilities: string[]
  ): Promise<UserService> => {
    const userService =
      await UserServiceDomain.loadUserServiceById(userServiceId);

    await withTransaction(async () => {
      await UserServiceDomain.deleteUserCapabilityById(userService.id);
      await UserServiceCapabilityHelper.insertCapabilities(capabilities, [
        userService,
      ]);
    });
    return UserServiceDomain.loadUserServiceById(userServiceId);
  },
};
