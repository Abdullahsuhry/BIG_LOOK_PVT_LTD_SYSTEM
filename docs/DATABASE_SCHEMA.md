# Database Schema & Entity Design: BIG LOOK PVT LTD

The database employs a fully normalized relational schema designed for PostgreSQL and SQLite via SQLAlchemy 2.0. All monetary figures use `Numeric(14, 2)` / `Decimal` to avoid floating-point inaccuracies.

---

## Entity Relationship Overview

### 1. Identity & RBAC
- **users**: `id`, `email`, `hashed_password`, `full_name`, `phone`, `is_active`, `is_superuser`, `is_first_login_done`, `created_at`, `updated_at`.
- **roles**: `id`, `name` (Super Admin, Admin, Production Manager, Inventory Manager, Sales Manager, Warehouse Manager, Finance Manager, Delivery Manager, Dealer, Customer), `description`.
- **permissions**: `id`, `code` (`dashboard:view`, `inventory:manage`, `production:manage`, `orders:manage`, etc.), `name`, `module`.
- **user_roles**: `user_id` (FK), `role_id` (FK).
- **role_permissions**: `role_id` (FK), `permission_id` (FK).
- **otp_records**: `id`, `user_id` (FK), `email`, `otp_hash`, `salt`, `purpose`, `expires_at`, `attempts_count`, `is_used`, `created_at`.
- **audit_logs**: `id`, `user_id` (FK), `action`, `entity_type`, `entity_id`, `details`, `ip_address`, `created_at`.

### 2. Supply Chain & Raw Materials
- **suppliers**: `id`, `name`, `contact_person`, `email`, `phone`, `country`, `currency`, `payment_terms`, `address`.
- **import_orders**: `id`, `order_number`, `supplier_id` (FK), `order_date`, `expected_arrival_date`, `status`, `exchange_rate`, `freight_cost`, `customs_duty`, `port_charges`, `insurance_cost`, `total_landed_cost_lkr`.
- **import_order_items**: `id`, `import_order_id` (FK), `raw_material_id` (FK), `quantity_ordered`, `quantity_received`, `unit_price_foreign`, `allocated_expenses_lkr`, `unit_landed_cost_lkr`.
- **raw_materials**: `id`, `name`, `sku`, `barcode`, `category`, `uom`, `min_stock_level`, `current_stock`, `avg_landed_cost`.
- **material_batches**: `id`, `batch_number`, `raw_material_id` (FK), `warehouse_id` (FK), `initial_quantity`, `current_quantity`, `landed_unit_cost`, `arrival_date`.

### 3. Factory & Manufacturing
- **product_categories**: `id`, `name`, `slug`, `description`, `parent_id` (FK).
- **products**: `id`, `name`, `sku`, `barcode`, `category_id` (FK), `description`, `cost_price`, `retail_price`, `wholesale_price`, `min_order_quantity`, `min_stock_alert`, `is_active`.
- **product_variants**: `id`, `product_id` (FK), `name`, `sku`, `color`, `size`, `additional_price`, `stock_quantity`.
- **product_images**: `id`, `product_id` (FK), `image_url`, `is_primary`, `display_order`.
- **bills_of_materials** (BOM): `id`, `product_id` (FK), `raw_material_id` (FK), `quantity_required`, `wastage_allowance_percent`, `notes`.
- **production_orders**: `id`, `order_number`, `product_id` (FK), `warehouse_id` (FK), `target_quantity`, `produced_quantity`, `rejected_quantity`, `status`, `scheduled_start_date`, `calculated_unit_cost`, `total_production_cost`.
- **production_materials**: `id`, `production_order_id` (FK), `material_batch_id` (FK), `planned_quantity`, `consumed_quantity`, `wastage_quantity`, `unit_cost`.
- **production_quality_checks**: `id`, `production_order_id` (FK), `inspector_id` (FK), `inspection_date`, `units_inspected`, `units_passed`, `units_rejected`, `status`.

### 4. Warehouses & Inventory Movements
- **warehouses**: `id`, `name`, `code`, `location`, `district`, `contact_phone`.
- **inventory**: `id`, `warehouse_id` (FK), `product_id` (FK), `quantity_on_hand`, `quantity_reserved`, `quantity_available`.
- **inventory_transactions**: `id`, `transaction_type`, `reference_id`, `warehouse_id` (FK), `product_id` (FK), `raw_material_id` (FK), `quantity`, `unit_cost`.
- **stock_transfers**: `id`, `transfer_number`, `source_warehouse_id` (FK), `destination_warehouse_id` (FK), `product_id` (FK), `quantity`, `status`.

### 5. Customers, Orders & Payments
- **customers**: `id`, `user_id` (FK), `customer_type`, `business_name`, `business_reg_no`, `tax_no`, `credit_limit`, `outstanding_balance`, `is_dealer_approved`.
- **addresses**: `id`, `customer_id` (FK), `recipient_name`, `phone`, `street_address`, `city`, `district`, `is_default`.
- **carts** & **cart_items**: Temporary active baskets.
- **orders**: `id`, `order_number`, `customer_id` (FK), `order_type`, `order_status`, `payment_status`, `payment_method`, `subtotal`, `tax_amount`, `delivery_fee`, `total_amount`, `shipping_address_id` (FK), `warehouse_id` (FK).
- **order_items**: `id`, `order_id` (FK), `product_id` (FK), `product_name`, `sku`, `unit_price`, `quantity`, `total_price`.
- **order_status_history**: `id`, `order_id` (FK), `old_status`, `new_status`, `changed_by_user_id` (FK), `notes`.
- **invoices**: `id`, `invoice_number`, `order_id` (FK), `invoice_date`, `due_date`, `total_due`, `amount_paid`, `balance_due`, `status`.
- **payments**: `id`, `payment_number`, `invoice_id` (FK), `payment_method`, `reference_number`, `amount`, `verification_status`.

### 6. Island Distribution & AI Analytics
- **district_settings**: `id`, `name` (25 Sri Lanka districts), `province`, `standard_delivery_fee`, `express_delivery_fee`, `estimated_days`.
- **delivery_providers**: `id`, `name`, `code`, `contact_phone`.
- **deliveries**: `id`, `delivery_number`, `order_id` (FK), `provider_id` (FK), `status`, `driver_name`, `driver_phone`, `dispatched_at`, `delivered_at`.
- **proof_of_deliveries**: `id`, `delivery_id` (FK), `recipient_name`, `recorded_at`.
- **ai_conversations**, **ai_messages**, **ai_tool_logs**: Full audit log of AI assistant inquiries and structured tool executions.
