/** Valores de los tipos ENUM de la base de datos. */

export const ROLES = /** @type {const} */ (['admin', 'cajero', 'cliente']);
export const UNIDADES = /** @type {const} */ (['pieza', 'kg', 'litro', 'paquete']);
export const METODOS_PAGO = /** @type {const} */ (['efectivo', 'tarjeta', 'transferencia']);
export const ESTADOS_VENTA = /** @type {const} */ (['completada', 'cancelada']);

/** Columnas de `usuarios` que se pueden devolver (nunca password_hash). */
export const CAMPOS_USUARIO = 'id, nombre, email, rol, activo, creado_en';

/** Producto con su categoría embebida. */
export const CAMPOS_PRODUCTO = `
	id, categoria_id, codigo_barras, nombre, descripcion,
	precio_compra, precio_venta, stock_actual, stock_minimo,
	unidad_medida, activo,
	categorias ( id, nombre )
`;

/** Venta sin partidas, para listados. */
export const CAMPOS_VENTA = `
	id, usuario_id, total, metodo_pago, monto_recibido, cambio_devuelto,
	estado, fecha_venta,
	usuarios ( id, nombre )
`;

/** Venta con su ticket completo. */
export const CAMPOS_VENTA_DETALLE = `
	${CAMPOS_VENTA},
	detalle_ventas (
		id, producto_id, cantidad, precio_unitario, subtotal,
		productos ( id, nombre, codigo_barras, unidad_medida )
	)
`;

/** Compra sin partidas, para listados. */
export const CAMPOS_COMPRA = `
	id, usuario_id, proveedor, numero_factura, total, fecha_compra,
	usuarios ( id, nombre )
`;

/** Compra con sus partidas. */
export const CAMPOS_COMPRA_DETALLE = `
	${CAMPOS_COMPRA},
	detalle_compras (
		id, producto_id, cantidad, precio_unitario, subtotal,
		productos ( id, nombre, codigo_barras, unidad_medida )
	)
`;
