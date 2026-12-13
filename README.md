# Sticker Audio Studio

Aplicación web para preparar videos cuadrados con audio y convertirlos en stickers con sonido desde WhatsApp cuando la función está disponible en la cuenta.

## Funciones iniciales
- Importar video o imagen desde el dispositivo.
- Añadir una pista de audio independiente.
- Ajustar duración y puntos de inicio.
- Vista previa de enlaces públicos de TikTok compatibles con el formato de inserción.
- Exportar MP4 cuadrado de 512 × 512, H.264 y audio AAC.
- Procesamiento en el navegador mediante FFmpeg WebAssembly.

## Desarrollo
Requiere Node.js 20 o superior.

```bash
npm install
npm run dev
```

Compilar: `npm run build`.

## Publicación
El repositorio incluye GitHub Actions para compilar y publicar en GitHub Pages. La URL prevista será:
https://darvispolanco.github.io/sticker-audio-studio/

## TikTok y WhatsApp
La vista previa de TikTok no descarga ni extrae el video. Las restricciones de acceso, autenticación y CORS impiden garantizar la importación directa de cualquier enlace. Si el video no puede importarse desde el enlace, guarda una copia mediante las opciones oficiales de TikTok e impórtala como archivo.

La aplicación prepara un MP4 con imagen y sonido. La conversión a sticker nativo con icono de audio se realiza dentro de WhatsApp, si la función está habilitada para esa cuenta y versión. El MP4 no es por sí solo un sticker nativo.

## Privacidad
Los archivos se procesan en el navegador y no se envían a un servidor de Sticker Audio Studio. FFmpeg WebAssembly se carga desde un CDN externo.

Proyecto independiente; no afiliado a WhatsApp, Meta ni TikTok.