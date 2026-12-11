-- ============================================================================
-- GroupCart - Neighbourhood Grocery Group Buying Platform
-- PostgreSQL 17 Database Schema
-- ============================================================================

DROP TABLE IF EXISTS group_messages CASCADE;
DROP TABLE IF EXISTS wishlists CASCADE;
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS deliveries CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS order_items CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS group_members CASCADE;
DROP TABLE IF EXISTS group_orders CASCADE;
DROP TABLE IF EXISTS cart_items CASCADE;
DROP TABLE IF EXISTS carts CASCADE;
DROP TABLE IF EXISTS products CASCADE;
DROP TABLE IF EXISTS pickup_points CASCADE;
DROP TABLE IF EXISTS stores CASCADE;
DROP TABLE IF EXISTS addresses CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS communities CASCADE;

-- 1. Communities (Villages / Colonies / Gated & Non-Gated Delivery Zones)
CREATE TABLE communities (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    community_type VARCHAR(20) NOT NULL DEFAULT 'GATED',
    city VARCHAR(80) NOT NULL,
    postal_code VARCHAR(20) NOT NULL,
    zone_name VARCHAR(80) NOT NULL,
    center_latitude NUMERIC(9,6) NOT NULL,
    center_longitude NUMERIC(9,6) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_communities_zone ON communities (zone_name, active);

-- 2. Users (Customers, Shop Owners, Admins)
CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    role VARCHAR(30) NOT NULL DEFAULT 'CUSTOMER',
    primary_community_id BIGINT REFERENCES communities (id),
    village_town VARCHAR(120),
    colony_area VARCHAR(140),
    profile_photo_url VARCHAR(500),
    delivery_preference VARCHAR(30) NOT NULL DEFAULT 'COMMON_PICKUP',
    notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_users_community ON users (primary_community_id);

-- 3. Addresses
CREATE TABLE addresses (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    community_id BIGINT NOT NULL REFERENCES communities (id),
    community_type VARCHAR(20) NOT NULL DEFAULT 'GATED',
    label VARCHAR(60) NOT NULL,
    community_name_input VARCHAR(140),
    street_line1 VARCHAR(200) NOT NULL,
    street_line2 VARCHAR(200),
    apartment_or_house VARCHAR(80) NOT NULL,
    flat_number VARCHAR(60),
    locality VARCHAR(140),
    landmark VARCHAR(160),
    postal_code VARCHAR(20) NOT NULL,
    latitude NUMERIC(9,6),
    longitude NUMERIC(9,6),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_addresses_user ON addresses (user_id);
CREATE INDEX idx_addresses_community ON addresses (community_id);

-- 4. Participating Stores / Shops
CREATE TABLE stores (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(140) NOT NULL,
    description VARCHAR(500) NOT NULL,
    community_id BIGINT NOT NULL REFERENCES communities (id),
    owner_user_id BIGINT REFERENCES users (id),
    address_text VARCHAR(255) NOT NULL,
    minimum_order_value NUMERIC(10,2) NOT NULL,
    base_delivery_fee NUMERIC(10,2) NOT NULL,
    doorstep_surcharge NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    tax_rate_percent NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    default_allocation_method VARCHAR(30) NOT NULL DEFAULT 'EQUAL',
    admin_configured_delivery_share NUMERIC(10,2),
    max_group_members_default INT NOT NULL DEFAULT 6,
    opening_hours VARCHAR(80) NOT NULL,
    supports_combined_delivery BOOLEAN NOT NULL DEFAULT TRUE,
    estimated_delivery_minutes INT NOT NULL DEFAULT 45,
    rating NUMERIC(3,2) NOT NULL DEFAULT 4.80,
    verified BOOLEAN NOT NULL DEFAULT TRUE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_stores_community ON stores (community_id, active);

-- 5. Pickup Points
CREATE TABLE pickup_points (
    id BIGSERIAL PRIMARY KEY,
    community_id BIGINT NOT NULL REFERENCES communities (id),
    hub_category VARCHAR(40) NOT NULL DEFAULT 'CLUBHOUSE',
    name VARCHAR(140) NOT NULL,
    landmark VARCHAR(180) NOT NULL,
    address_text VARCHAR(255) NOT NULL,
    instructions VARCHAR(300) NOT NULL,
    max_daily_capacity INT NOT NULL DEFAULT 40,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_pickup_points_community ON pickup_points (community_id, active);

-- 6. Products
CREATE TABLE products (
    id BIGSERIAL PRIMARY KEY,
    store_id BIGINT NOT NULL REFERENCES stores (id),
    sku VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,
    category VARCHAR(80) NOT NULL,
    description VARCHAR(600) NOT NULL,
    unit_label VARCHAR(50) NOT NULL,
    price NUMERIC(10,2) NOT NULL,
    mrp NUMERIC(10,2) NOT NULL,
    stock_quantity INT NOT NULL,
    image_url VARCHAR(500),
    badge VARCHAR(60),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_products_store_cat ON products (store_id, category, active);

-- 7. Carts
CREATE TABLE carts (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
    store_id BIGINT REFERENCES stores (id),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_carts_store ON carts (store_id);

-- 8. Cart Items
CREATE TABLE cart_items (
    id BIGSERIAL PRIMARY KEY,
    cart_id BIGINT NOT NULL REFERENCES carts (id) ON DELETE CASCADE,
    product_id BIGINT NOT NULL REFERENCES products (id),
    quantity INT NOT NULL,
    unit_price_snapshot NUMERIC(10,2) NOT NULL,
    added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (cart_id, product_id)
);
CREATE INDEX idx_cart_items_product ON cart_items (product_id);

-- 9. Wishlists
CREATE TABLE wishlists (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    product_id BIGINT NOT NULL REFERENCES products (id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, product_id)
);

-- 10. Group Orders
CREATE TABLE group_orders (
    id BIGSERIAL PRIMARY KEY,
    group_code VARCHAR(32) NOT NULL UNIQUE,
    title VARCHAR(160) NOT NULL,
    community_id BIGINT NOT NULL REFERENCES communities (id),
    store_id BIGINT NOT NULL REFERENCES stores (id),
    delivery_method VARCHAR(30) NOT NULL,
    allocation_method VARCHAR(30) NOT NULL DEFAULT 'EQUAL',
    admin_configured_share NUMERIC(10,2),
    pickup_point_id BIGINT REFERENCES pickup_points (id),
    creator_id BIGINT NOT NULL REFERENCES users (id),
    status VARCHAR(30) NOT NULL,
    min_order_value NUMERIC(10,2) NOT NULL,
    base_delivery_fee NUMERIC(10,2) NOT NULL,
    current_subtotal NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    member_count INT NOT NULL DEFAULT 0,
    max_members INT NOT NULL,
    closing_time TIMESTAMPTZ NOT NULL,
    scheduled_delivery_window VARCHAR(120),
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_group_match ON group_orders (store_id, delivery_method, status, closing_time);
CREATE INDEX idx_group_community ON group_orders (community_id, status);

-- 11. Group Members
CREATE TABLE group_members (
    id BIGSERIAL PRIMARY KEY,
    group_order_id BIGINT NOT NULL REFERENCES group_orders (id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users (id),
    address_id BIGINT REFERENCES addresses (id),
    cart_subtotal_snapshot NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    delivery_fee_share NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(30) NOT NULL,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (group_order_id, user_id)
);
CREATE INDEX idx_group_members_user ON group_members (user_id, status);

-- 12. Real-Time Group Chat Messages
CREATE TABLE group_messages (
    id BIGSERIAL PRIMARY KEY,
    group_order_id BIGINT NOT NULL REFERENCES group_orders (id) ON DELETE CASCADE,
    sender_id BIGINT REFERENCES users (id) ON DELETE SET NULL,
    sender_display_name VARCHAR(120) NOT NULL,
    sender_role VARCHAR(30) NOT NULL DEFAULT 'CUSTOMER',
    message_type VARCHAR(30) NOT NULL DEFAULT 'TEXT',
    content VARCHAR(1000) NOT NULL,
    product_id BIGINT REFERENCES products (id) ON DELETE SET NULL,
    product_snapshot JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_group_messages_group ON group_messages (group_order_id, created_at);

-- 13. Orders
CREATE TABLE orders (
    id BIGSERIAL PRIMARY KEY,
    order_number VARCHAR(40) NOT NULL UNIQUE,
    group_order_id BIGINT NOT NULL REFERENCES group_orders (id),
    user_id BIGINT NOT NULL REFERENCES users (id),
    store_id BIGINT NOT NULL REFERENCES stores (id),
    address_id BIGINT REFERENCES addresses (id),
    pickup_point_id BIGINT REFERENCES pickup_points (id),
    delivery_method VARCHAR(30) NOT NULL,
    items_subtotal NUMERIC(10,2) NOT NULL,
    delivery_fee_share NUMERIC(10,2) NOT NULL,
    doorstep_charge NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    tax_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    total_amount NUMERIC(10,2) NOT NULL,
    status VARCHAR(30) NOT NULL,
    placed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_orders_user ON orders (user_id, placed_at DESC);
CREATE INDEX idx_orders_group ON orders (group_order_id);

-- 14. Order Items
CREATE TABLE order_items (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    product_id BIGINT NOT NULL REFERENCES products (id),
    product_name_snapshot VARCHAR(160) NOT NULL,
    unit_label_snapshot VARCHAR(50) NOT NULL,
    quantity INT NOT NULL,
    unit_price NUMERIC(10,2) NOT NULL,
    line_total NUMERIC(10,2) NOT NULL
);
CREATE INDEX idx_order_items_order ON order_items (order_id);

-- 15. Payments
CREATE TABLE payments (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL UNIQUE REFERENCES orders (id) ON DELETE CASCADE,
    transaction_ref VARCHAR(64) NOT NULL UNIQUE,
    method VARCHAR(40) NOT NULL,
    amount NUMERIC(10,2) NOT NULL,
    status VARCHAR(30) NOT NULL,
    simulated BOOLEAN NOT NULL DEFAULT TRUE,
    simulation_note VARCHAR(255) NOT NULL,
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Deliveries
CREATE TABLE deliveries (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL UNIQUE REFERENCES orders (id) ON DELETE CASCADE,
    group_order_id BIGINT NOT NULL REFERENCES group_orders (id),
    delivery_method VARCHAR(30) NOT NULL,
    pickup_point_id BIGINT REFERENCES pickup_points (id),
    address_id BIGINT REFERENCES addresses (id),
    tracking_code VARCHAR(48) NOT NULL UNIQUE,
    courier_name VARCHAR(120) NOT NULL,
    status VARCHAR(30) NOT NULL,
    estimated_window VARCHAR(100) NOT NULL,
    simulated BOOLEAN NOT NULL DEFAULT TRUE,
    simulation_note VARCHAR(255) NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_deliveries_group ON deliveries (group_order_id);

-- 17. Notifications
CREATE TABLE notifications (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    group_order_id BIGINT REFERENCES group_orders (id) ON DELETE SET NULL,
    order_id BIGINT REFERENCES orders (id) ON DELETE SET NULL,
    type VARCHAR(40) NOT NULL,
    title VARCHAR(160) NOT NULL,
    message VARCHAR(500) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notifications_user_read ON notifications (user_id, is_read, created_at DESC);
