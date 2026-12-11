import { fetchServiceInstanceById } from '@/components/service/service-instance.server';
import { notFound } from 'next/navigation';
import PageLoader from './page-loader';

interface ServiceReleasesPageProps {
  params: Promise<{ serviceInstanceId: string }>;
}

const Page = async ({ params }: ServiceReleasesPageProps) => {
  const { serviceInstanceId } = await params;
  const serviceInstance = await fetchServiceInstanceById(
    decodeURIComponent(serviceInstanceId)
  );
  if (!serviceInstance) {
    notFound();
  }

  return <PageLoader serviceInstance={serviceInstance} />;
};

export default Page;
