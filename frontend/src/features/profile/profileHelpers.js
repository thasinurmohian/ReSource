export const ROLE_OPTIONS = [
  {
    value: "buyer",
    label: "Buyer",
    description: "Browse nearby materials, send requests, negotiate prices, and message sellers."
  },
  {
    value: "seller",
    label: "Seller",
    description: "Publish surplus construction materials and respond to buyer requests."
  },
  {
    value: "both",
    label: "Buyer and seller",
    description: "Both publish surplus materials and request materials from other sellers."
  }
];

export function getRoleLabel(role) {
  const match = ROLE_OPTIONS.find(option => option.value === role);
  return match ? match.label : role || "Not set";
}

export function normalizeProfile(profile, firebaseUser = null) {
  return {
    displayName: profile?.display_name ?? profile?.displayName ?? "",
    email: profile?.email ?? firebaseUser?.email ?? "",
    phone: profile?.phone ?? profile?.phone_number ?? "",
    avatarUrl: profile?.avatar_url ?? profile?.avatarUrl ?? "",
    role: profile?.role ?? "",
    createdAt: profile?.created_at ?? profile?.createdAt ?? null,
    updatedAt: profile?.updated_at ?? profile?.updatedAt ?? null
  };
}

export function getInitials(displayName, email) {
  const source = (displayName || email || "R").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function formatProfileDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

export function isValidHttpUrl(value) {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateProfileForm(values) {
  const errors = {};
  const displayName = (values.displayName || "").trim();
  const phone = (values.phone || "").trim();
  const avatarUrl = (values.avatarUrl || "").trim();
  const role = values.role || "";

  if (!displayName) {
    errors.displayName = "Full name is required.";
  } else if (displayName.length < 2) {
    errors.displayName = "Full name must be at least 2 characters.";
  } else if (displayName.length > 100) {
    errors.displayName = "Full name must be 100 characters or fewer.";
  }

  if (phone) {
    const digitsOnly = phone.replace(/\D/g, "");
    if (!/^[+\d\s()-]{7,20}$/.test(phone) || digitsOnly.length < 7 || digitsOnly.length > 15) {
      errors.phone = "Enter a valid phone number (7–15 digits) or leave it blank.";
    }
  }

  if (avatarUrl && !isValidHttpUrl(avatarUrl)) {
    errors.avatarUrl = "Avatar URL must start with http:// or https://.";
  } else if (avatarUrl.length > 500) {
    errors.avatarUrl = "Avatar URL must be 500 characters or fewer.";
  }

  if (!ROLE_OPTIONS.some(option => option.value === role)) {
    errors.role = "Please select a valid account role.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: {
      displayName,
      phone: phone || null,
      avatarUrl: avatarUrl || null,
      role
    }
  };
}
