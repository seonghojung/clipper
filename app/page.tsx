import { PrismaticFlowHome } from "@/components/clipper/home-variants";
import {
  DEFAULT_NEIGHBORHOOD,
  DEFAULT_PACKAGE_ID,
  getAvailableSlots,
  getBookingOptions,
} from "@/lib/clipper/data";

export const dynamic = "force-dynamic";

export default async function Home() {
  // Both queries are independent, so the default slots load alongside the options.
  const [{ packages, neighborhoods }, defaultSlots] = await Promise.all([
    getBookingOptions(),
    // A slot lookup failure shouldn't take down the page; the form can refetch.
    getAvailableSlots(DEFAULT_NEIGHBORHOOD, DEFAULT_PACKAGE_ID).catch((error: unknown) => {
      console.error("Could not load default booking slots", error);
      return [];
    }),
  ]);

  const hasDefaultPackage = packages.some((pkg) => pkg.id === DEFAULT_PACKAGE_ID);
  const hasDefaultNeighborhood = neighborhoods.includes(DEFAULT_NEIGHBORHOOD);

  return (
    <PrismaticFlowHome
      packages={packages}
      neighborhoods={neighborhoods}
      initialPackageId={hasDefaultPackage ? DEFAULT_PACKAGE_ID : (packages[0]?.id ?? "")}
      initialNeighborhood={hasDefaultNeighborhood ? DEFAULT_NEIGHBORHOOD : (neighborhoods[0] ?? "")}
      // getAvailableSlots already returns [] when either default is missing.
      initialSlots={defaultSlots}
    />
  );
}
