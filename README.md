# Sticker Audio Studio

Creador de **stickers animados con audio individual** para WhatsApp. Disponible como página web y como aplicación Android con el creador integrado.

## Flujo de creación

1. Abre Sticker Audio Studio en la web o instala la aplicación Android.
2. Importa uno o hasta tres videos por tanda. En Android, el selector del sistema permite elegir videos y pistas de audio.
3. Usa el audio original o selecciona una pista propia.
4. Genera la animación WebP (512 × 512) y el sonido AAC/M4A por separado.
5. Guarda cada sticker en la colección local.
6. Reúne entre 3 y 30 stickers animados con audio.
7. En la aplicación Android, el paquete se importa directamente desde el creador. También puedes elegir un ZIP desde Descargas mediante **Importar ZIP**.
8. En **Mis paquetes**, pulsa **Agregar paquete a WhatsApp** y confirma la importación.

## Aplicación Android

La aplicación incluye el creador web dentro de un WebView seguro y un puente nativo Android. La creación de paquetes no depende del menú de compartir del navegador: el ZIP se transfiere directamente al almacenamiento privado de la aplicación.

- **Crear stickers**: interfaz de creación integrada.
- **Importar ZIP**: abre el selector de documentos de Android; no solicita acceso general al almacenamiento.
- **Mis paquetes**: muestra los paquetes importados y permite agregarlos a WhatsApp.
- **ContentProvider**: expone los archivos WebP y de audio a WhatsApp mediante la integración de stickers; informa MIME exacto (`audio/ogg` para Opus y `audio/mp4` para M4A).
- **Validación de audio**: comprueba tamaño, extensión y cabecera real Ogg/MP4 antes de importar; no acepta archivos con extensión falsa.

[Descargar el APK de Android desde GitHub Actions](https://github.com/Darvispolanco/sticker-audio-studio/actions/workflows/android-build.yml)

## Requisitos de WhatsApp

- Los paquetes animados admiten entre 3 y 30 stickers.
- WebP animado: 512 × 512, hasta 500 KB y máximo 10 segundos.
- Audio: Opus en contenedor Ogg (`.opus`, recomendado) o AAC en MP4/M4A (`.m4a`, sin edit list); hasta 1 MB y máximo 10 segundos.
- Se necesita una versión de WhatsApp Android compatible con stickers con sonido.

## Componentes

- `src/`: creador React + Vite; FFmpeg WebAssembly realiza la conversión.
- `android/`: aplicación Android nativa, WebView, puente JavaScript/Android, importador ZIP y ContentProvider.
- `.github/workflows/`: publicación web y compilación del APK con el creador web incluido.

## Desarrollo web

```bash
npm install
npm run dev
npm run build
```

## Compilar Android

La compilación Android debe incluir primero los recursos web:

```bash
npm install
npm run build -- --base=./
mkdir -p android/app/src/main/assets/web
cp -R dist/. android/app/src/main/assets/web/
cd android
gradle :app:assembleDebug
```

El APK se genera en `android/app/build/outputs/apk/debug/app-debug.apk`. GitHub Actions realiza estos pasos automáticamente y publica el APK como artefacto.

## Privacidad y permisos

Los videos y audios se procesan en el dispositivo. La aplicación solo necesita permiso de Internet para descargar el motor multimedia FFmpeg. Para seleccionar videos, audios o ZIP, utiliza el selector del sistema Android; no se solicita permiso general para leer todo el almacenamiento. Los paquetes importados se guardan en el espacio privado de la aplicación.

## Estado de validación

La compilación del creador web y del APK Android se ejecuta mediante GitHub Actions. El generador intenta Opus y recurre a M4A AAC si el motor WebAssembly no dispone del codificador Opus. La aplicación valida la cabecera del contenedor y el ContentProvider publica el MIME correcto. La reproducción final debe comprobarse en un dispositivo real con WhatsApp Android 2.26.48.10 o posterior antes de considerar validado todo el flujo.

## Actualizaciones dentro de Android

La aplicación incluye el botón **Actualizar**. Consulta la última publicación Android de GitHub Releases, compara su versión con la instalada y abre el APK cuando existe una versión posterior. Si no hay una publicación o no hay conexión, la aplicación informa el resultado sin borrar los paquetes guardados.

Las actualizaciones instalables deben publicarse como Releases de GitHub y adjuntar un APK firmado con la misma clave que todas las versiones anteriores. Android rechaza una actualización cuya firma no coincida; por eso no se deben usar APK de depuración como actualizaciones de producción.

### Configuración única de firma

Antes de publicar la primera actualización firmada, crea un almacén de claves Android (JKS) y guarda estos cuatro valores en **Settings → Secrets and variables → Actions** del repositorio:

- `ANDROID_KEYSTORE_BASE64`: contenido del JKS codificado en Base64.
- `ANDROID_KEY_ALIAS`: alias de la clave.
- `ANDROID_KEY_PASSWORD`: contraseña de la clave.
- `ANDROID_STORE_PASSWORD`: contraseña del almacén.

Con esos secretos configurados, publicar un tag como `v1.1.1` ejecuta `.github/workflows/android-release.yml`, compila el APK firmado y lo adjunta a una Release. Conserva una copia segura de la clave: perderla impediría actualizar las instalaciones firmadas con ella.
