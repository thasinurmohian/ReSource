import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/AuthContext.jsx";
import {
  isWishlisted as checkWishlisted,
  loadWishlist,
  removeWishlistItem,
  saveWishlist,
  toggleWishlistItem
} from "./wishlistHelpers.js";

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { firebaseUser } = useAuth();
  const userKey = firebaseUser?.uid || "guest";
  const [items, setItems] = useState(() => loadWishlist(userKey));

  useEffect(() => {
    setItems(loadWishlist(userKey));
  }, [userKey]);

  const toggleItem = useCallback(
    listing => {
      setItems(prev => {
        const next = toggleWishlistItem(prev, listing);
        saveWishlist(next, userKey);
        return next;
      });
    },
    [userKey]
  );

  const removeItem = useCallback(
    listingId => {
      setItems(prev => {
        const next = removeWishlistItem(prev, listingId);
        saveWishlist(next, userKey);
        return next;
      });
    },
    [userKey]
  );

  const isSaved = useCallback(listingId => checkWishlisted(items, listingId), [items]);

  const value = useMemo(
    () => ({
      items,
      count: items.length,
      toggleItem,
      removeItem,
      isSaved
    }),
    [items, toggleItem, removeItem, isSaved]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be used inside WishlistProvider");
  return ctx;
}
