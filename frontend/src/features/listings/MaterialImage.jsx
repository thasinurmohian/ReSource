import { useEffect, useState } from "react";
import { Package } from "lucide-react";
import { extractListingImages } from "./listingHelpers.js";

export default function MaterialImage({ listing, className = "h-40 w-full", iconSize = 40 }) {
  const images = extractListingImages(listing);
  const primarySrc = images[0] || "";
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [primarySrc]);

  if (primarySrc && !failed) {
    return (
      <div className={`overflow-hidden bg-emerald-50 ${className}`}>
        <img
          src={primarySrc}
          alt={listing?.title ? `${listing.title} photo` : "Construction material photo"}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center bg-emerald-50 text-leaf ${className}`}
      aria-hidden="true"
    >
      <Package size={iconSize} />
    </div>
  );
}
