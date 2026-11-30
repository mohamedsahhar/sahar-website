import { prisma } from "@/lib/prisma";
import { notFound, permanentRedirect } from "next/navigation";
import { dysonCaseSlug, legacyDysonCaseSlug, repairCasePath } from "@/lib/repair-case-path";
import Link from "next/link";
import Script from "next/script";
import LightboxImage from "@/app/components/LightboxImage";
import { getDeviceDisplayName } from "@/lib/naming";

export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const repair = await prisma.repairCase.findFirst({
    where: { slug: slug === dysonCaseSlug ? legacyDysonCaseSlug : slug },
    include: {
      device: {
        include: { brand: true },
      },
    },
  });

  if (!repair) {
    return {
      title: "Repair",
    };
  }

  const deviceName = repair.device
    ? getDeviceDisplayName(repair.device.brand?.name, repair.device.name)
    : "Device";

  const title = repair.title;

  const description = `Professional repair service for ${deviceName}. ${repair.problem?.slice(0, 120) ?? ""}`;

  return {
    title,
    description,
    alternates: {
      canonical: repairCasePath(repair.slug),
    },
    openGraph: {
      title,
      description,
      url: repairCasePath(repair.slug),
      images: repair.images?.length ? [repair.images[0]] : [],
    },
  };
}
export default async function RepairPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const repair = await prisma.repairCase.findFirst({
    where: { slug: slug === dysonCaseSlug ? legacyDysonCaseSlug : slug },
    include: {
      device: {
        include: { brand: true },
      },
    },
  });

  if (!repair) notFound();
  if (repair.slug === legacyDysonCaseSlug && slug !== dysonCaseSlug) permanentRedirect(repairCasePath(repair.slug));

  const relatedRepairs = await prisma.repairCase.findMany({
    where: {
      deviceId: repair.deviceId,
      NOT: { id: repair.id },
    },
    take: 3,
  });

  const deviceName =
    repair.device
      ? getDeviceDisplayName(repair.device.brand?.name, repair.device.name)
      : "Device";

  const deviceSlug = repair.device?.slug;
  const brandName = repair.device?.brand?.name;
  const brandSlug = repair.device?.brand?.slug;

  const galleryImages = repair.images || [];
  const pageUrl = `https://www.sa7arrepair.com${repairCasePath(repair.slug)}`;
  const repairSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: repair.title,
    description: `${repair.problem} ${repair.solution}`.slice(0, 300),
    url: pageUrl,
    image: galleryImages,
    serviceType: `${deviceName} repair`,
    areaServed: { "@type": "City", name: "New Cairo" },
    provider: {
      "@type": "LocalBusiness",
      name: "Sa7ar Quick Care",
      url: "https://www.sa7arrepair.com",
      telephone: "+201021024094",
    },
  };

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-8 py-8">
      <Script
        id={`repair-service-schema-${repair.id}`}
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(repairSchema) }}
      />

      <nav className="mb-6 text-sm text-gray-500" aria-label="Breadcrumb">
        <Link href="/cases" className="hover:text-gray-900 hover:underline">Repair Cases</Link>
        {brandName && brandSlug && <>{" / "}<Link href={`/repairs/${brandSlug}`} className="hover:text-gray-900 hover:underline">{brandName}</Link></>}
        {deviceSlug && <>{" / "}<Link href={`/devices/${deviceSlug}`} className="hover:text-gray-900 hover:underline">{deviceName}</Link></>}
      </nav>

      <h1 className="text-3xl font-bold mb-4 text-gray-900">
        {repair.title}
      </h1>

      <p className="text-gray-700 mb-3">
        Professional repair service for {deviceName} in New Cairo.
      </p>

      {/* LINKS */}
      <div className="mb-6 text-sm text-gray-600 flex flex-wrap gap-3">

        {deviceSlug && (
          <Link href={`/devices/${deviceSlug}`} className="underline hover:text-blue-600">
            View all {deviceName} repairs
          </Link>
        )}

        {brandName && brandSlug && (
          <Link href={`/repairs/${brandSlug}`} className="underline hover:text-blue-600">
            View all {brandName} repairs
          </Link>
        )}

      </div>

      {/* GALLERY */}
      {galleryImages.length > 0 && (
        <div className="mb-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {galleryImages.map((img: string, index: number) => (
            <LightboxImage
              key={index}
              src={img}
              alt={`${repair.title} image ${index + 1}`}
            />
          ))}
        </div>
      )}

      {/* VIDEO (SMALL + USE FIRST IMAGE) */}
      {repair.videoUrl && (
        <div className="mb-8">

          <h2 className="text-lg font-semibold mb-3 text-gray-900">
            Repair Video
          </h2>

          <a
            href={repair.videoUrl}
            target="_blank"
            className="inline-block group"
          >
            <div className="w-64 sm:w-72 aspect-video rounded-xl overflow-hidden border bg-gray-100 relative">

              {/* THUMBNAIL FROM FIRST IMAGE */}
              {galleryImages[0] && (
                <img
                  src={galleryImages[0]}
                  className="w-full h-full object-cover group-hover:scale-105 transition"
                />
              )}

              {/* PLAY BUTTON */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-12 h-12 bg-black/70 rounded-full flex items-center justify-center">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-6 h-6 text-white"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
              </div>

            </div>

            <p className="text-sm text-gray-500 mt-2">
              Watch on Instagram
            </p>
          </a>

        </div>
      )}

      {/* CONTENT */}
      <div className="space-y-6">

        <div>
          <h2 className="text-xl font-semibold mb-2 text-gray-900">Problem</h2>
          <p className="text-gray-700">{repair.problem}</p>
        </div>

        <div>
          <h2 className="text-xl font-semibold mb-2 text-gray-900">Solution</h2>
          <p className="text-gray-700">{repair.solution}</p>
        </div>

        {repair.repairTime && (
          <div>
            <h2 className="text-xl font-semibold mb-2 text-gray-900">Repair Time</h2>
            <p className="text-gray-700">{repair.repairTime}</p>
          </div>
        )}

      </div>

      {/* CTA */}
      <div className="mt-10 p-6 bg-gray-100 rounded-xl text-center">
        <h3 className="text-lg font-semibold mb-2 text-gray-900">
          Need a similar repair?
        </h3>
        <p className="text-gray-600 mb-4">
          Contact us for fast and professional repair service.
        </p>
        <a
          href="https://wa.me/201021024094"
          target="_blank"
          className="inline-block bg-green-600 text-white px-6 py-3 rounded-lg font-medium"
        >
          Contact us on WhatsApp
        </a>
      </div>

      {/* RELATED */}
      {relatedRepairs.length > 0 && (
        <div className="mt-12">
          <h2 className="text-xl font-semibold mb-4 text-gray-900">
            Related Repairs
          </h2>

          <div className="grid gap-4">
            {relatedRepairs.map((item: any) => (
              <Link
                key={item.id}
                href={repairCasePath(item.slug)}
                className="block p-4 border rounded-lg hover:bg-gray-50"
              >
                <p className="font-medium text-gray-800">
                  {item.title}
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
