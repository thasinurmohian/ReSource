import { splitRequestsByRole } from "../requests/requestHelpers.js";

export function computeRequestStats(requests, profile) {
  const { buyerRequests, sellerRequests } = splitRequestsByRole(requests, profile);

  const countByStatus = (list, status) => list.filter(item => item.status === status).length;

  return {
    sentTotal: buyerRequests.length,
    sentPending: countByStatus(buyerRequests, "pending"),
    sentAccepted: countByStatus(buyerRequests, "accepted"),
    sentCompleted: countByStatus(buyerRequests, "completed"),
    incomingTotal: sellerRequests.length,
    incomingPending: countByStatus(sellerRequests, "pending"),
    incomingAccepted: countByStatus(sellerRequests, "accepted"),
    incomingCompleted: countByStatus(sellerRequests, "completed")
  };
}

export function filterSellerListings(listings, profile) {
  if (!Array.isArray(listings) || profile?.id === null || profile?.id === undefined) {
    return [];
  }
  return listings.filter(item => {
    const sellerId = item?.seller_id ?? item?.sellerId;
    return sellerId !== null && sellerId !== undefined && Number(sellerId) === Number(profile.id);
  });
}

export function extractCompletedExchanges(requests, profile = null) {
  const { buyerRequests, sellerRequests } = splitRequestsByRole(requests, profile);

  const annotate = (list, roleInExchange) =>
    list
      .filter(item => item.status === "completed")
      .map(item => ({
        ...item,
        roleInExchange,
        agreedPrice:
          item.listingIsFree
            ? 0
            : item.latestOfferPrice !== null && item.latestOfferPrice !== undefined
              ? item.latestOfferPrice
              : item.listingPrice,
        completedAt: item.updatedAt || item.createdAt || null
      }));

  return [...annotate(buyerRequests, "buyer"), ...annotate(sellerRequests, "seller")].sort((a, b) => {
    const tA = a.completedAt ? new Date(a.completedAt).getTime() : 0;
    const tB = b.completedAt ? new Date(b.completedAt).getTime() : 0;
    return tB - tA;
  });
}
