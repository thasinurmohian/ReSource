-- ============================================================
-- ReSource Database Schema
-- Database: resource_db
-- Compatibility: MySQL 8.0+
-- ============================================================

-- ------------------------------------------------------------
-- Table: profiles
-- Stores user profile information linked to Firebase Auth.
-- ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS profiles (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    firebase_uid VARCHAR(128) NOT NULL UNIQUE,
    display_name VARCHAR(100) NOT NULL,
    email VARCHAR(254) NULL,
    phone VARCHAR(20) NULL,
    avatar_url VARCHAR(500) NULL,
    role ENUM('buyer', 'seller', 'both') NOT NULL DEFAULT 'buyer',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- ------------------------------------------------------------
-- Table: listings
-- Stores construction materials posted by sellers.
-- Each listing belongs to an existing user profile.
-- ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS listings (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    seller_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(160) NOT NULL,
    description TEXT NOT NULL,

    category ENUM(
        'Bricks',
        'Cement',
        'Steel',
        'Timber',
        'Tiles',
        'Sand',
        'Aggregate',
        'Doors and windows',
        'Other'
    ) NOT NULL,

    quantity DECIMAL(10,3) NOT NULL,
    unit VARCHAR(50) NOT NULL,

    `condition` ENUM(
        'New',
        'Like new',
        'Good',
        'Used',
        'Needs repair'
    ) NOT NULL,

    price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    is_free BOOLEAN NOT NULL DEFAULT FALSE,
    address VARCHAR(500) NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    -- Indexes for efficient listing queries.
    KEY idx_listings_seller_id (seller_id),
    KEY idx_listings_category (category),
    KEY idx_listings_created_at (created_at),

    -- Link each listing to its seller profile.
    CONSTRAINT fk_listings_seller
        FOREIGN KEY (seller_id)
        REFERENCES profiles(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    -- Listing quantity must be at least 0.001.
    CONSTRAINT chk_listing_quantity
        CHECK (quantity >= 0.001),

    -- Price cannot be negative.
    CONSTRAINT chk_listing_price
        CHECK (price >= 0),

    -- Free listings must have a zero price.
    CONSTRAINT chk_listing_free_price
        CHECK (is_free = FALSE OR price = 0)

) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;
