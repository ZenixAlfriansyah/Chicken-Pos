CREATE TABLE store_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO store_settings (key, value) VALUES
  ('data_version', '1'), ('store_name', 'Kasir Ayam Crispy'), ('weekly_target', '0');

CREATE TABLE products (
  id TEXT PRIMARY KEY, name TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price > 0),
  cost INTEGER CHECK (cost IS NULL OR cost >= 0),
  active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_products_name ON products(lower(name));
CREATE TABLE addons (
  id TEXT PRIMARY KEY, name TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0),
  cost INTEGER CHECK (cost IS NULL OR cost >= 0),
  active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_addons_name ON addons(lower(name));

CREATE TABLE transactions (
  id TEXT PRIMARY KEY, idempotency_key TEXT NOT NULL UNIQUE,
  local_date TEXT NOT NULL,
  created_at TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'cash',
  total INTEGER NOT NULL, main_qty INTEGER NOT NULL, addon_qty INTEGER NOT NULL,
  cogs INTEGER NOT NULL DEFAULT 0, cogs_known INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX idx_tx_date ON transactions(local_date);
CREATE TABLE transaction_items (
  id TEXT PRIMARY KEY,
  transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  name TEXT NOT NULL, price INTEGER NOT NULL, cost INTEGER,
  qty INTEGER NOT NULL, line_total INTEGER NOT NULL, position INTEGER NOT NULL
);
CREATE INDEX idx_items_tx ON transaction_items(transaction_id);
CREATE INDEX idx_items_product ON transaction_items(product_id);
CREATE TABLE transaction_item_addons (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES transaction_items(id) ON DELETE CASCADE,
  transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  addon_id TEXT NOT NULL REFERENCES addons(id),
  name TEXT NOT NULL, price INTEGER NOT NULL, cost INTEGER,
  qty INTEGER NOT NULL, line_total INTEGER NOT NULL
);
CREATE INDEX idx_tia_tx ON transaction_item_addons(transaction_id);
CREATE INDEX idx_tia_addon ON transaction_item_addons(addon_id);

CREATE TABLE daily_reports (
  local_date TEXT PRIMARY KEY, closed_at TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1, tx_count INTEGER NOT NULL, revenue INTEGER NOT NULL
);
CREATE TABLE expenses (
  id TEXT PRIMARY KEY, name TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  local_date TEXT NOT NULL, note TEXT, created_at TEXT NOT NULL
);
CREATE INDEX idx_exp_date ON expenses(local_date);
CREATE TABLE stock_movements (
  id TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES products(id),
  qty_delta INTEGER NOT NULL, reason TEXT NOT NULL, ref_id TEXT, created_at TEXT NOT NULL
);
CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY, action TEXT NOT NULL,
  entity TEXT, entity_id TEXT, detail TEXT, created_at TEXT NOT NULL
);
CREATE INDEX idx_audit_time ON audit_logs(created_at);

-- Isi awal (harga hanyalah contoh, ubah di menu Produk)
INSERT INTO products (id,name,price,active,sort,created_at,updated_at) VALUES
  (lower(hex(randomblob(16))),'Dada',13000,1,0,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  (lower(hex(randomblob(16))),'Paha Atas',11000,1,1,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  (lower(hex(randomblob(16))),'Paha Bawah',10000,1,2,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  (lower(hex(randomblob(16))),'Sayap',9000,1,3,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now'));
INSERT INTO addons (id,name,price,active,sort,created_at,updated_at) VALUES
  (lower(hex(randomblob(16))),'Original',0,1,0,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  (lower(hex(randomblob(16))),'Saus',2000,1,1,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  (lower(hex(randomblob(16))),'Saus Sadas',2000,1,2,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  (lower(hex(randomblob(16))),'Saus Mentai',3000,1,3,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  (lower(hex(randomblob(16))),'Geprek',3000,1,4,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  (lower(hex(randomblob(16))),'Nasi',5000,1,5,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now'));
