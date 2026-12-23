import { ProductReleaseManageCapability } from '@/components/product-release/product-release.utils';
import useServiceCapability from '@/hooks/use-service-capability';
import {
  FiligranProduct,
  ServiceInstanceItemFragment,
  ServiceRestriction,
} from '@graphql/generated';
import { useMemo } from 'react';

interface ProductReleaseCapabilities {
  manageCapabilities: ReadonlySet<ServiceRestriction>;
  isProductManager: boolean;
  managesMarketing: boolean;
  canReadReleases: boolean;
}

export const useProductReleaseCapabilities = (
  serviceInstance: ServiceInstanceItemFragment
): ProductReleaseCapabilities => {
  const managesOpencti = useServiceCapability(
    ProductReleaseManageCapability[FiligranProduct.Opencti],
    serviceInstance
  );
  const managesOpenaev = useServiceCapability(
    ProductReleaseManageCapability[FiligranProduct.Openaev],
    serviceInstance
  );
  const managesXtmhub = useServiceCapability(
    ProductReleaseManageCapability[FiligranProduct.Xtmhub],
    serviceInstance
  );
  const managesXtmone = useServiceCapability(
    ProductReleaseManageCapability[FiligranProduct.Xtmone],
    serviceInstance
  );
  const managesMarketing = useServiceCapability(
    ServiceRestriction.ManageMarketing,
    serviceInstance
  );

  return useMemo(() => {
    const manageCapabilities = new Set(
      [
        managesOpencti &&
          ProductReleaseManageCapability[FiligranProduct.Opencti],
        managesOpenaev &&
          ProductReleaseManageCapability[FiligranProduct.Openaev],
        managesXtmhub && ProductReleaseManageCapability[FiligranProduct.Xtmhub],
        managesXtmone && ProductReleaseManageCapability[FiligranProduct.Xtmone],
      ].filter((capability) => capability !== false)
    );
    const isProductManager = manageCapabilities.size > 0;
    return {
      manageCapabilities,
      isProductManager,
      managesMarketing,
      canReadReleases: isProductManager || managesMarketing,
    };
  }, [
    managesOpencti,
    managesOpenaev,
    managesXtmhub,
    managesXtmone,
    managesMarketing,
  ]);
};
