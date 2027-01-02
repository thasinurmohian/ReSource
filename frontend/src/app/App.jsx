import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import SiteLayout from "../components/SiteLayout.jsx";
import HomePage from "../features/listings/HomePage.jsx";
import ListingsPage from "../features/listings/ListingsPage.jsx";
import ListingDetailPage from "../features/listings/ListingDetailPage.jsx";
import ListingFormPage from "../features/listings/ListingFormPage.jsx";
import LoginPage from "../features/auth/LoginPage.jsx";
import RegisterPage from "../features/auth/RegisterPage.jsx";
import ProfilePage from "../features/profile/ProfilePage.jsx";
import RequestsPage from "../features/requests/RequestsPage.jsx";
import MessagesPage from "../features/messaging/MessagesPage.jsx";
import WishlistPage from "../features/wishlist/WishlistPage.jsx";
import NotificationsPage from "../features/notifications/NotificationsPage.jsx";
import DashboardPage from "../features/dashboard/DashboardPage.jsx";
import TransactionsPage from "../features/dashboard/TransactionsPage.jsx";
import { WishlistProvider } from "../features/wishlist/WishlistContext.jsx";
import { useAuth } from "../features/auth/AuthContext.jsx";

function Protected({ children }) {
  const { firebaseUser, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="container-shell py-20 text-center">Loading your account…</div>;
  return firebaseUser ? children : <Navigate to="/login" state={{ from: location }} replace />;
}

export default function App() {
  return (
    <WishlistProvider>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={<HomePage />} />
          <Route path="/materials" element={<ListingsPage />} />
          <Route path="/nearby" element={<ListingsPage initialNearby />} />
          <Route path="/materials/:id" element={<ListingDetailPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/dashboard" element={<Protected><DashboardPage /></Protected>} />
          <Route path="/profile" element={<Protected><ProfilePage /></Protected>} />
          <Route path="/requests" element={<Protected><RequestsPage /></Protected>} />
          <Route path="/messages" element={<Protected><MessagesPage /></Protected>} />
          <Route path="/notifications" element={<Protected><NotificationsPage /></Protected>} />
          <Route path="/transactions" element={<Protected><TransactionsPage /></Protected>} />
          <Route path="/listings/new" element={<Protected><ListingFormPage /></Protected>} />
          <Route path="/listings/:id/edit" element={<Protected><ListingFormPage mode="edit" /></Protected>} />
          <Route path="*" element={<div className="container-shell py-24 text-center"><h1 className="text-3xl font-bold">Page not found</h1></div>} />
        </Route>
      </Routes>
    </WishlistProvider>
  );
}
