En `admin/admin-productos.js`, al enviar el POST a `API_URL` (`action: "guardar_producto"`), varios campos están llegando vacíos a Google Sheets (solo llegan `id`, `precio`, `etapa` y `activo`).

Corrige el payload del `fetch` POST en `admin/admin-productos.js` para que envíe EXACTAMENTE estas claves (tomando los valores reales del formulario):
- `action`: `"guardar_producto"`
- `id`: código `#MST-...`
- `titulo`: valor del campo título
- `categoria`: valor del campo categoría
- `precio`: valor del campo precio
- `oferta`: valor del campo oferta (si existe, sino `""`)
- `descripcion_corta`: valor del campo descripción corta
- `especificaciones`: texto o array de especificaciones
- `imagen_url`: valor del campo URL de imagen
- `imagenBase64`: si se seleccionó un archivo de imagen, enviar SOLO la cadena Base64 limpia SIN el prefijo `data:image/...;base64,` (usando `.split(",")[1]`)
- `imagenMimeType`: tipo MIME de la imagen (ej. `"image/jpeg"`)
- `etapa`: valor del campo etapa
- `activo`: booleano del checkbox activo

Además, verifica que al recibir la respuesta exitosa del servidor (`res.producto`), se actualice la lista local con la `imagen_url` devuelta por Google Drive.