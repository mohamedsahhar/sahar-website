import Link from "next/link"
import type { Metadata } from "next"
import { prisma } from "@/lib/prisma"
import { duplicatePartyBox310Slug } from "@/lib/device-aliases"
import DevicesClient from "./DevicesClient"

export const metadata: Metadata = {
  title: "Devices We Repair in New Cairo",
  description:
    "Browse phones, AirPods, speakers, headphones, and other electronic devices repaired by Sa7ar Quick Care in New Cairo.",
  alternates: {
    canonical: "/devices",
  },
}

export default async function DevicesPage({
  searchParams,
}: {
  searchParams: Promise<{ brand?: string }>
}) {
  const { brand = "" } = await searchParams
  const devices = await prisma.device.findMany({
    where: { slug: { not: duplicatePartyBox310Slug } },
    include: {
      brand: true,
      repairs: {
        where: { images: { isEmpty: false } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 1,
        select: { images: true },
      },
    },
    orderBy: {
      name: "asc",
    },
  })

  const brands = await prisma.brand.findMany({
    orderBy: {
      name: "asc",
    },
  })

  const recentRepairs = await prisma.repairCase.findMany({
    take: 4,
    orderBy: {
      createdAt: "desc",
    },
    include: {
      device: {
        include: {
          brand: true,
        },
      },
    },
  })

  return (
    <main className="max-w-6xl mx-auto px-4 md:px-10 py-16">
      <h1 className="text-3xl font-bold mb-4 text-center">
        Devices We Repair
      </h1>

      <p className="text-gray-600 mb-10 text-center max-w-2xl mx-auto">
        At Sa7ar Quick Care we repair a wide range of electronic devices
        including headphones, speakers, smartphones, and Apple accessories.
      </p>

      <h2 className="text-2xl font-semibold mb-6">
        Repairable Devices
      </h2>

      <DevicesClient
        devices={devices.map(({ repairs, ...device }) => ({ ...device, coverPhoto: repairs[0]?.images[0] }))}
        brands={brands}
        initialBrand={brand}
      />

      <h2 className="text-2xl font-semibold mb-6 mt-12">
        Recent Repair Cases
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
        {recentRepairs.map((repair) => (
          <Link
            key={repair.id}
            href={`/cases/${repair.slug}`}
            className="block overflow-hidden rounded-xl border bg-white transition hover:shadow-md"
          >
            {repair.images[0] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={repair.images[0]}
                alt=""
                loading="lazy"
                decoding="async"
                className="aspect-video w-full object-cover"
              />
            )}
            <div className="p-5">
              <h3 className="font-semibold">{repair.title}</h3>
              <p className="mt-1 text-sm text-gray-500">
                {repair.device?.brand?.name} • {repair.device?.name}
              </p>
            </div>
          </Link>
        ))}
      </div>

      <div className="bg-gray-100 p-6 rounded-xl text-center">
        <h2 className="text-xl font-semibold mb-3">
          Need Your Device Repaired?
        </h2>

        <p className="text-gray-600 mb-4">
          Submit a repair request and our technicians will contact you quickly.
        </p>

        <Link
          href="/repair-request"
          className="inline-block bg-black text-white px-6 py-3 rounded-lg hover:bg-gray-800 transition"
        >
          Request a Repair
        </Link>
      </div>
    </main>
  )
}
