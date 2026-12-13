# Sticker Audio Studio

Creador de **stickers animados con audio individual** para WhatsApp.

## Flujo de creación

1. Importa un video local. Los enlaces de TikTok se pueden previsualizar; la página no descarga contenido desde TikTok.
2. Usa el audio original o selecciona una pista propia.
3. Genera la animación WebP (512 × 512) y el sonido AAC/M4A por separado.
4. Guarda cada sticker en la colección local del navegador.
5. Reúne entre 3 y 30 stickers animados con audio.
6. Comparte el ZIP del paquete con la aplicación Android Sticker Audio Studio.
7. En Android, pulsa **Agregar paquete a WhatsApp** y confirma la importación.

## Requisitos de WhatsApp

- Los paquetes animados admiten entre 3 y 30 stickers.
- WebP animado: 512 × 512, hasta 500 KB y máximo 10 segundos.
- Audio: AAC en M4A (sin edit list), hasta 1 MB y máximo 10 segundos.
- WhatsApp debe admitir stickers con sonido. La integración oficial actual documenta esta función para versiones compatibles de WhatsApp Android.

## Componentes

- `src/`: creador web React + Vite; FFmpeg WebAssembly realiza la conversión en el navegador.
- `android/`: aplicación Android complementaria que recibe paquetes ZIP, conserva los archivos y expone el ContentProvider que WhatsApp consulta.
- `.github/workflows/`: publicación web y compilación de la aplicación Android.

## Desarrollo web

```bash
npm install
npm run dev
npm run build
```

## Compilar Android

```bash
cd android
gradle :app:assembleDebug
```

El APK de depuración se genera en `android/app/build/outputs/apk/debug/app-debug.apk`.

## Privacidad

Los videos y audios se procesan localmente en el navegador. Los stickers guardados permanecen en IndexedDB del navegador. El ZIP solo se comparte cuando el usuario pulsa la acción de compartir.

## Estado

La web y el proyecto Android están implementados en esta rama. La integración debe probarse en un dispositivo Android real con una versión de WhatsApp compatible antes de considerarse verificada de extremo a extremo.
