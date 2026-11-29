-- Crear cliente genérico para Ventas Físicas (POS)
INSERT INTO "User" (id, email, name, role, "isBlacklisted", "updatedAt")
VALUES ('pos-customer-id-001', 'pos@osiiris.com', 'Cliente de Tienda Física', 'USER', false, NOW())
ON CONFLICT (email) DO NOTHING;
