-- ============================================================================
-- GroupCart - Sample Test Data for PostgreSQL 17 (INR ₹)
-- Demo Accounts:
--   Admin    : admin@groupcart.local / Admin@123
--   Customer : ananya@groupcart.local / Password@123
--   Customer : rohan@groupcart.local  / Password@123
--   Customer : karthik@groupcart.local / Password@123
--   Customer : priya.m@groupcart.local / Password@123
--   Customer : vikram@groupcart.local  / Password@123
-- ============================================================================

TRUNCATE TABLE
    group_messages,
    wishlists,
    notifications,
    deliveries,
    payments,
    order_items,
    orders,
    group_members,
    group_orders,
    cart_items,
    carts,
    products,
    pickup_points,
    stores,
    addresses,
    users,
    communities
RESTART IDENTITY CASCADE;

-- 1. Communities
INSERT INTO communities (id, code, name, community_type, city, postal_code, zone_name, center_latitude, center_longitude, active, created_at) VALUES
(1, 'GWR-01', 'Greenwood Residency', 'GATED', 'Bengaluru', '560038', 'Indiranagar East Zone', 12.971599, 77.641200, TRUE, NOW()),
(2, 'PPM-02', 'Prestige Palm Meadows', 'GATED', 'Bengaluru', '560038', 'Indiranagar East Zone', 12.974800, 77.644500, TRUE, NOW()),
(3, 'HAL-03', '12th Main HAL Layout', 'NON_GATED', 'Bengaluru', '560008', 'Indiranagar East Zone', 12.968200, 77.638900, TRUE, NOW()),
(4, 'KRM-04', 'Koramangala 4th Block', 'NON_GATED', 'Bengaluru', '560034', 'Koramangala South Zone', 12.935200, 77.624500, TRUE, NOW());

-- 2. Users (BCrypt hashes for Admin@123 and Password@123)
INSERT INTO users (id, full_name, email, password_hash, phone, role, primary_community_id, village_town, colony_area, delivery_preference, notifications_enabled, enabled, created_at, updated_at) VALUES
(1, 'Meera Krishnan', 'admin@groupcart.local', '$2a$10$j7QV23tiWCEhiY0lzboLceZpGqb9A9BKvqZu9FkyY2J8Cwf44MFd2', '+91-98450-10000', 'ADMIN', 1, 'Bengaluru', 'Indiranagar East Zone', 'COMMON_PICKUP', TRUE, TRUE, NOW(), NOW()),
(2, 'Ananya Sharma', 'ananya@groupcart.local', '$2a$10$QDAlnmsyagQTd4ATjOZzXeAXKl3FDyiNwjKqKn0SBFkNAeFRSQ9fS', '+91-98450-10101', 'CUSTOMER', 1, 'Bengaluru', 'Greenwood Residency', 'COMMON_PICKUP', TRUE, TRUE, NOW(), NOW()),
(3, 'Rohan Verma', 'rohan@groupcart.local', '$2a$10$QDAlnmsyagQTd4ATjOZzXeAXKl3FDyiNwjKqKn0SBFkNAeFRSQ9fS', '+91-98450-10102', 'CUSTOMER', 1, 'Bengaluru', 'Greenwood Residency', 'COMMON_PICKUP', TRUE, TRUE, NOW(), NOW()),
(4, 'Karthik Rao', 'karthik@groupcart.local', '$2a$10$QDAlnmsyagQTd4ATjOZzXeAXKl3FDyiNwjKqKn0SBFkNAeFRSQ9fS', '+91-98450-10103', 'CUSTOMER', 2, 'Bengaluru', 'Prestige Palm Meadows', 'DOORSTEP', TRUE, TRUE, NOW(), NOW()),
(5, 'Priya Menon', 'priya.m@groupcart.local', '$2a$10$QDAlnmsyagQTd4ATjOZzXeAXKl3FDyiNwjKqKn0SBFkNAeFRSQ9fS', '+91-98450-10104', 'CUSTOMER', 3, 'Bengaluru', 'HAL 2nd Stage', 'COMMON_PICKUP', TRUE, TRUE, NOW(), NOW()),
(6, 'Vikram Desai', 'vikram@groupcart.local', '$2a$10$QDAlnmsyagQTd4ATjOZzXeAXKl3FDyiNwjKqKn0SBFkNAeFRSQ9fS', '+91-98450-10105', 'CUSTOMER', 4, 'Bengaluru', 'Koramangala 4th Block', 'COMMON_PICKUP', TRUE, TRUE, NOW(), NOW());

-- 3. Addresses
INSERT INTO addresses (id, user_id, community_id, community_type, label, community_name_input, street_line1, street_line2, apartment_or_house, flat_number, locality, landmark, postal_code, latitude, longitude, is_default, created_at) VALUES
(1, 2, 1, 'GATED', 'Home', 'Greenwood Residency', '100 Feet Road, Indiranagar', 'Tower A', 'Block A', 'A-402', NULL, 'Beside Clubhouse', '560038', 12.971600, 77.641210, TRUE, NOW()),
(2, 3, 1, 'GATED', 'Home', 'Greenwood Residency', '100 Feet Road, Indiranagar', 'Tower B', 'Block B', 'B-108', NULL, 'Near North Gate', '560038', 12.971700, 77.641300, TRUE, NOW()),
(3, 4, 2, 'GATED', 'Villa', 'Prestige Palm Meadows', 'HAL Old Airport Road', NULL, 'Phase 2', 'Villa 14', NULL, 'Central Park Lawn', '560038', 12.974820, 77.644510, TRUE, NOW()),
(4, 5, 3, 'NON_GATED', 'Home', '12th Main HAL Layout', '12th Main Road', '2nd Cross', 'House #44', NULL, 'HAL 2nd Stage', 'Opposite Bakery Corner', '560008', 12.968210, 77.638910, TRUE, NOW()),
(5, 6, 4, 'NON_GATED', 'Residence', 'Koramangala 4th Block', '80 Feet Road', '5th Cross', '#218 Ground Floor', NULL, 'Koramangala 4th Block', 'Near BDA Complex', '560034', 12.935210, 77.624510, TRUE, NOW());

-- 4. Participating Stores
INSERT INTO stores (id, code, name, description, community_id, address_text, minimum_order_value, base_delivery_fee, doorstep_surcharge, tax_rate_percent, default_allocation_method, admin_configured_delivery_share, max_group_members_default, opening_hours, supports_combined_delivery, estimated_delivery_minutes, rating, verified, active, created_at) VALUES
(1, 'FRESHBASKET', 'FreshBasket Neighbourhood Mart', 'Daily milk packets, farm eggs, fresh breads, fruits & household staples with pooled community delivery.', 1, '82, 100 Feet Road, Indiranagar, Bengaluru', 200.00, 30.00, 15.00, 0.00, 'EQUAL', NULL, 6, '06:30 - 22:30', TRUE, 35, 4.90, TRUE, TRUE, NOW()),
(2, 'NAMMAKIRANA', 'Namma Organic Kirana', 'Local cold-pressed essentials, organic dairy, fresh vegetables, and proportional delivery sharing.', 3, '19, 12th Main HAL 2nd Stage, Bengaluru', 250.00, 40.00, 20.00, 5.00, 'PROPORTIONAL', NULL, 5, '07:00 - 22:00', TRUE, 45, 4.80, TRUE, TRUE, NOW()),
(3, 'GREENLEAF', 'GreenLeaf Supermart', 'South Bengaluru neighbourhood grocery partner with cold-chain pickup drops.', 4, '412, 80 Feet Road, Koramangala 4th Block', 300.00, 35.00, 15.00, 0.00, 'EQUAL', NULL, 6, '07:00 - 23:00', TRUE, 50, 4.70, TRUE, TRUE, NOW());

-- 5. Pickup Points
INSERT INTO pickup_points (id, community_id, hub_category, name, landmark, address_text, instructions, max_daily_capacity, active, created_at) VALUES
(1, 1, 'CLUBHOUSE', 'Greenwood Community Clubhouse', 'Main Clubhouse Reception', 'Greenwood Residency, Central Courtyard', 'Collect chilled grocery crates from Clubhouse Counter #1 using your GroupCart order code.', 60, TRUE, NOW()),
(2, 1, 'SECURITY_RECEPTION', 'Greenwood Main Gate Security Reception', 'Main Entry Gatehouse', 'Greenwood Residency, North Gate', 'Show your confirmation code at security reception rack.', 40, TRUE, NOW()),
(3, 2, 'DESIGNATED_COLLECTION_AREA', 'Palm Meadows Parcel Bay', 'Block C Pergola', 'Prestige Palm Meadows, Central Avenue', 'Insulated drop shelves beside mail kiosk.', 45, TRUE, NOW()),
(4, 3, 'LOCAL_PICKUP_LOCATION', '12th Main Corner Bookshop & Hub', 'Opposite SBI ATM', '42, 12th Main HAL 2nd Stage', 'Agreed local pickup point open until 9:30 PM.', 35, TRUE, NOW()),
(5, 3, 'PARTICIPATING_STORE', 'Namma Organic Kirana Store Counter', 'Store Express Window', '19, 12th Main HAL 2nd Stage', 'Direct express pickup from participating local store counter.', 50, TRUE, NOW()),
(6, 4, 'APPROVED_COLLECTION_POINT', 'Koramangala 4th Block Residents Kiosk', 'BDA Park North Gate', '80 Feet Road, Koramangala 4th Block', 'Community-approved pickup kiosk beside BDA Park.', 45, TRUE, NOW());

-- 6. Products
INSERT INTO products (id, store_id, sku, name, category, description, unit_label, price, mrp, stock_quantity, image_url, badge, active, created_at) VALUES
(1, 1, 'FB-MLK-30', 'Milk packet', 'Milk and dairy', 'Fresh pasteurised toned cow milk delivered daily from local cooperative dairies.', '500 ml', 30.00, 32.00, 150, NULL, 'Daily Essential', TRUE, NOW()),
(2, 1, 'FB-BRD-40', 'Bread', 'Bread and bakery', 'Soft freshly baked whole wheat sandwich loaf with zero artificial preservatives.', '400 g loaf', 40.00, 45.00, 80, NULL, 'Fresh Baked', TRUE, NOW()),
(3, 1, 'FB-EGG-60', 'Eggs', 'Eggs', 'Protein-rich farm fresh white eggs hygienically packed in recyclable pulp tray.', '6 pcs', 60.00, 68.00, 90, NULL, 'Farm Fresh', TRUE, NOW()),
(4, 1, 'FB-CRD-50', 'Curd', 'Milk and dairy', 'Thick creamy homestyle dahi set naturally from fresh milk.', '400 g cup', 50.00, 55.00, 100, NULL, 'Probiotic', TRUE, NOW()),
(5, 1, 'FB-BTR-70', 'Butter', 'Milk and dairy', 'Rich salted table butter made from pure cream for toast and cooking.', '100 g pack', 70.00, 75.00, 75, NULL, 'Creamy', TRUE, NOW()),
(6, 1, 'FB-BAN-40', 'Bananas', 'Fruits', 'Naturally ripened sweet Yelakki bananas handpicked from Karnataka farms.', '500 g (6-8 pcs)', 40.00, 48.00, 120, NULL, 'Local Farm', TRUE, NOW()),
(7, 1, 'FB-RIC-80', 'Rice', 'Household products', 'Aged Sona Masoori raw rice ideal for everyday family meals.', '1 kg bag', 80.00, 95.00, 95, NULL, 'Pantry Staple', TRUE, NOW()),
(8, 1, 'FB-BIS-20', 'Biscuits', 'Snacks', 'Crispy whole-grain digestive tea-time biscuits.', '150 g pack', 20.00, 25.00, 160, NULL, 'Value Pack', TRUE, NOW()),
(9, 1, 'FB-TOM-35', 'Fresh Tomatoes', 'Vegetables', 'Vine-ripened red hybrid tomatoes great for curries and salads.', '500 g', 35.00, 42.00, 110, NULL, 'Farm Fresh', TRUE, NOW()),
(10, 1, 'FB-ONN-45', 'Red Onions', 'Vegetables', 'Crisp Nashik red onions sorted and cleaned for kitchen prep.', '1 kg', 45.00, 54.00, 130, NULL, 'Daily Staple', TRUE, NOW()),
(11, 1, 'FB-CHA-75', 'Assam Masala Tea', 'Beverages', 'Strong aromatic CTC tea blend infused with cardamom and ginger.', '250 g', 75.00, 90.00, 65, NULL, 'Popular', TRUE, NOW()),
(12, 1, 'FB-DSH-95', 'Lemon Dishwash Gel', 'Household products', 'Concentrated grease-cutting dishwash liquid gentle on hands.', '500 ml', 95.00, 115.00, 70, NULL, 'Home Care', TRUE, NOW()),
(13, 2, 'NK-APL-120', 'Shimla Apples', 'Fruits', 'Crisp sweet orchard-picked red apples rich in fibre.', '1 kg', 120.00, 145.00, 60, NULL, 'Orchard Fresh', TRUE, NOW()),
(14, 2, 'NK-SPN-30', 'Organic Palak Spinach', 'Vegetables', 'Pesticide-free tender spinach bunches harvested this morning.', '250 g', 30.00, 38.00, 85, NULL, 'Organic', TRUE, NOW()),
(15, 2, 'NK-COF-110', 'South Indian Filter Coffee', 'Beverages', 'Freshly ground 80:20 Arabica-chicory filter coffee roast.', '250 g', 110.00, 130.00, 55, NULL, 'Roaster Pick', TRUE, NOW()),
(16, 2, 'NK-DET-135', 'Eco Liquid Laundry Detergent', 'Household products', 'Plant-based low-foam washing liquid for top and front load washers.', '1 L', 135.00, 160.00, 50, NULL, 'Eco Friendly', TRUE, NOW()),
(17, 3, 'GL-MLK-30', 'Milk packet', 'Milk and dairy', 'Fresh toned milk pouch chilled straight from morning dairy run.', '500 ml', 30.00, 32.00, 140, NULL, 'Daily Essential', TRUE, NOW()),
(18, 3, 'GL-JCE-90', 'Cold-Pressed Mango Juice', 'Beverages', 'Alphonso mango pulp blend with no added preservatives.', '1 L', 90.00, 110.00, 65, NULL, 'Chilled', TRUE, NOW()),
(19, 3, 'GL-MKN-55', 'Roasted Salted Makhana', 'Snacks', 'Crunchy foxnuts slow-roasted in olive oil with Himalayan salt.', '90 g', 55.00, 70.00, 80, NULL, 'Healthy Snack', TRUE, NOW()),
(20, 3, 'GL-TWL-65', '2-Ply Kitchen Paper Towels', 'Household products', 'Absorbent eco-certified virgin pulp kitchen rolls.', '2 rolls', 65.00, 80.00, 75, NULL, 'Home Care', TRUE, NOW());

-- 7. Carts
INSERT INTO carts (id, user_id, store_id, updated_at) VALUES
(1, 1, NULL, NOW()),
(2, 2, NULL, NOW()),
(3, 3, NULL, NOW()),
(4, 4, NULL, NOW()),
(5, 5, NULL, NOW()),
(6, 6, NULL, NOW());

-- 8. Group Orders
INSERT INTO group_orders (id, group_code, title, community_id, store_id, delivery_method, allocation_method, admin_configured_share, pickup_point_id, creator_id, status, min_order_value, base_delivery_fee, current_subtotal, member_count, max_members, closing_time, scheduled_delivery_window, version, created_at, updated_at) VALUES
(1, 'GRP-GWR-101', 'Greenwood Morning Dairy & Essentials', 1, 1, 'COMMON_PICKUP', 'EQUAL', NULL, 1, 3, 'OPEN', 200.00, 30.00, 180.00, 3, 6, NOW() + INTERVAL '4 hours', 'Today, 06:30 PM - 07:30 PM', 0, NOW(), NOW()),
(2, 'GRP-GWR-102', 'Indiranagar Doorstep Evening Basket', 1, 1, 'DOORSTEP', 'PROPORTIONAL', NULL, NULL, 4, 'PENDING_CONFIRMATION', 200.00, 45.00, 230.00, 2, 5, NOW() + INTERVAL '6 hours', 'Today, 07:30 PM - 08:30 PM', 0, NOW(), NOW()),
(3, 'GRP-HAL-201', '12th Main Organic Kirana Pool', 3, 2, 'COMMON_PICKUP', 'PROPORTIONAL', NULL, 4, 5, 'OPEN', 250.00, 40.00, 165.00, 1, 5, NOW() + INTERVAL '8 hours', 'Tomorrow, 08:00 AM - 09:00 AM', 0, NOW(), NOW()),
(4, 'GRP-GWR-099', 'Greenwood Weekend Grocery Pool', 1, 1, 'COMMON_PICKUP', 'EQUAL', NULL, 1, 2, 'COMPLETED', 200.00, 30.00, 240.00, 2, 5, NOW() - INTERVAL '2 hours', 'Collected', 0, NOW() - INTERVAL '8 hours', NOW() - INTERVAL '1 hour');

-- 9. Group Members
INSERT INTO group_members (id, group_order_id, user_id, address_id, cart_subtotal_snapshot, delivery_fee_share, status, joined_at) VALUES
(1, 1, 3, 2, 60.00, 10.00, 'JOINED', NOW()),
(2, 1, 4, 3, 70.00, 10.00, 'JOINED', NOW()),
(3, 1, 5, 4, 50.00, 10.00, 'JOINED', NOW()),
(4, 2, 4, 3, 130.00, 25.43, 'JOINED', NOW()),
(5, 2, 5, 4, 100.00, 19.57, 'JOINED', NOW()),
(6, 3, 5, 4, 165.00, 40.00, 'JOINED', NOW()),
(7, 4, 2, 1, 140.00, 15.00, 'CHECKED_OUT', NOW() - INTERVAL '7 hours'),
(8, 4, 3, 2, 100.00, 15.00, 'CHECKED_OUT', NOW() - INTERVAL '6 hours');

-- 10. Initial Real-Time Group Chat Seed Messages
INSERT INTO group_messages (id, group_order_id, sender_id, sender_display_name, sender_role, message_type, content, product_id, product_snapshot, created_at) VALUES
(1, 1, 3, 'Rohan V.', 'ADMIN', 'ANNOUNCEMENT', 'Morning dairy run closes in 4 hours! Adding just ₹20 more unlocks FreshBasket ₹200 target cleanly.', NULL, NULL, NOW() - INTERVAL '35 minutes'),
(2, 1, 5, 'Priya M.', 'CUSTOMER', 'PRODUCT_SHARE', 'Grabbing two packs of the ₹30 Milk packet—super fresh cooperative batch today.', 1, '{"id":1,"name":"Milk packet","price":30,"unitLabel":"500 ml","storeName":"FreshBasket Neighbourhood Mart"}'::jsonb, NOW() - INTERVAL '18 minutes');

-- 11. Historical Orders
INSERT INTO orders (id, order_number, group_order_id, user_id, store_id, address_id, pickup_point_id, delivery_method, items_subtotal, delivery_fee_share, doorstep_charge, tax_amount, total_amount, status, placed_at, updated_at) VALUES
(1, 'ORD-2026-GWR01', 4, 2, 1, 1, 1, 'COMMON_PICKUP', 140.00, 15.00, 0.00, 0.00, 155.00, 'COMPLETED', NOW() - INTERVAL '5 hours', NOW() - INTERVAL '1 hour'),
(2, 'ORD-2026-GWR02', 4, 3, 1, 2, 1, 'COMMON_PICKUP', 100.00, 15.00, 0.00, 0.00, 115.00, 'COMPLETED', NOW() - INTERVAL '5 hours', NOW() - INTERVAL '1 hour');

-- 12. Order Items
INSERT INTO order_items (id, order_id, product_id, product_name_snapshot, unit_label_snapshot, quantity, unit_price, line_total) VALUES
(1, 1, 1, 'Milk packet', '500 ml', 2, 30.00, 60.00),
(2, 1, 7, 'Rice', '1 kg bag', 1, 80.00, 80.00),
(3, 2, 3, 'Eggs', '6 pcs', 1, 60.00, 60.00),
(4, 2, 2, 'Bread', '400 g loaf', 1, 40.00, 40.00);

-- 13. Payments
INSERT INTO payments (id, order_id, transaction_ref, method, amount, status, simulated, simulation_note, paid_at, created_at) VALUES
(1, 1, 'SIM-TX-GWR202601', 'SIMULATED_UPI', 155.00, 'PAID', TRUE, 'SIMULATED PAYMENT GATEWAY: Processed locally in sandbox mode. No real bank or UPI debit occurred.', NOW() - INTERVAL '5 hours', NOW() - INTERVAL '5 hours'),
(2, 2, 'SIM-TX-GWR202602', 'SIMULATED_CARD', 115.00, 'PAID', TRUE, 'SIMULATED PAYMENT GATEWAY: Processed locally in sandbox mode. No real bank or card debit occurred.', NOW() - INTERVAL '5 hours', NOW() - INTERVAL '5 hours');

-- 14. Deliveries
INSERT INTO deliveries (id, order_id, group_order_id, delivery_method, pickup_point_id, address_id, tracking_code, courier_name, status, estimated_window, simulated, simulation_note, updated_at) VALUES
(1, 1, 4, 'COMMON_PICKUP', 1, 1, 'SIM-TRK-GWR-001', 'GroupCart Community Runner (Simulated)', 'COMPLETED', 'Collected at Greenwood Community Clubhouse', TRUE, 'SIMULATED LOGISTICS INTEGRATION: Consolidated store dispatch and pickup status simulated locally.', NOW() - INTERVAL '1 hour'),
(2, 2, 4, 'COMMON_PICKUP', 1, 2, 'SIM-TRK-GWR-002', 'GroupCart Community Runner (Simulated)', 'COMPLETED', 'Collected at Greenwood Community Clubhouse', TRUE, 'SIMULATED LOGISTICS INTEGRATION: Consolidated store dispatch and pickup status simulated locally.', NOW() - INTERVAL '1 hour');

-- 15. Notifications
INSERT INTO notifications (id, user_id, group_order_id, order_id, type, title, message, is_read, created_at) VALUES
(1, 2, 4, 1, 'DELIVERY_UPDATE', 'Order Completed at Greenwood Clubhouse', 'Your consolidated GroupCart order ORD-2026-GWR01 has been picked up.', FALSE, NOW() - INTERVAL '1 hour'),
(2, 2, 1, NULL, 'SYSTEM', 'Nearby group GRP-GWR-101 needs only ₹20!', '3 neighbours in Indiranagar East Zone have pooled ₹180/₹200 at FreshBasket Mart. Add a ₹30 Milk packet to unlock!', FALSE, NOW()),
(3, 3, 1, NULL, 'GROUP_JOINED', '3 neighbours joined GRP-GWR-101', 'Current pool is ₹180/₹200. Shared delivery fee is down to ₹10.00 per member.', FALSE, NOW());

-- Sync BIGSERIAL sequences after seeded explicit primary keys
SELECT setval(pg_get_serial_sequence('communities', 'id'), COALESCE((SELECT MAX(id) FROM communities), 1));
SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE((SELECT MAX(id) FROM users), 1));
SELECT setval(pg_get_serial_sequence('addresses', 'id'), COALESCE((SELECT MAX(id) FROM addresses), 1));
SELECT setval(pg_get_serial_sequence('stores', 'id'), COALESCE((SELECT MAX(id) FROM stores), 1));
SELECT setval(pg_get_serial_sequence('pickup_points', 'id'), COALESCE((SELECT MAX(id) FROM pickup_points), 1));
SELECT setval(pg_get_serial_sequence('products', 'id'), COALESCE((SELECT MAX(id) FROM products), 1));
SELECT setval(pg_get_serial_sequence('carts', 'id'), COALESCE((SELECT MAX(id) FROM carts), 1));
SELECT setval(pg_get_serial_sequence('group_orders', 'id'), COALESCE((SELECT MAX(id) FROM group_orders), 1));
SELECT setval(pg_get_serial_sequence('group_members', 'id'), COALESCE((SELECT MAX(id) FROM group_members), 1));
SELECT setval(pg_get_serial_sequence('group_messages', 'id'), COALESCE((SELECT MAX(id) FROM group_messages), 1));
SELECT setval(pg_get_serial_sequence('orders', 'id'), COALESCE((SELECT MAX(id) FROM orders), 1));
SELECT setval(pg_get_serial_sequence('order_items', 'id'), COALESCE((SELECT MAX(id) FROM order_items), 1));
SELECT setval(pg_get_serial_sequence('payments', 'id'), COALESCE((SELECT MAX(id) FROM payments), 1));
SELECT setval(pg_get_serial_sequence('deliveries', 'id'), COALESCE((SELECT MAX(id) FROM deliveries), 1));
SELECT setval(pg_get_serial_sequence('notifications', 'id'), COALESCE((SELECT MAX(id) FROM notifications), 1));
