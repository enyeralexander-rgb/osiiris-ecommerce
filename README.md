# OSIIRIS — Luxury E-Commerce Editorial

> **Versión pública del código.** Copia de solo lectura publicada como muestra de trabajo de [Alexander Urbaneja](https://github.com/enyeralexander-rgb): sin historial de commits, sin credenciales ni datos reales. Además, se retiraron la integración con PayPal y la subida y verificación de comprobantes de pago: el checkout compila, pero esas acciones devuelven un aviso.

**OSIIRIS** es una plataforma de comercio electrónico de moda de alta gama diseñada específicamente para el mercado venezolano. Presenta una estética *'Liquid Glass'* fuertemente inspirada en editoriales minimalistas contemporáneas, la cual eleva la percepción de marca y enfoca la atención en el impacto visual de los productos.

Desarrollada bajo estándares de producción robustos, la plataforma integra un **motor de pagos híbrido**, una arquitectura de datos centrada en SQL puro sin ORMs (para máxima eficiencia y cero latencia), y un avanzado sistema automatizado de control de stock y comunicaciones.

---

## 1. Introducción y Stack Tecnológico

La aplicación ha sido construida para garantizar rendimiento, seguridad y escalabilidad con las siguientes herramientas principales:

- **Core & Interfaz:** Next.js 16 (App Router), React 19
- **Estilo:** Tailwind CSS v4 (Estética *Liquid Glass*) y animaciones vía Framer Motion
- **Base de Datos:** PostgreSQL interactuando estrictamente mediante sentencias SQL crudas (Raw SQL)
- **Autenticación:** Auth.js v5 integrando Credenciales y Google OAuth 2.0
- **Almacenamiento:** Vercel Blob (Assets/Catálogo) y Cloudinary (Comprobantes transitorios)
- **Seguridad Perimetral:** Upstash Redis (Rate-limiting en Server Actions)
- **Pagos Internacionales:** PayPal SDK v6 y Binance Pay API v3
- **Notificaciones:** NodeMailer con diseño *Editorial Glass*

---

## 2. Guía de Instalación Local

Para ejecutar el proyecto en tu entorno local y conectarlo a una base de datos PostgreSQL, sigue los siguientes pasos detallados:

### Paso 1: Clonar Repositorio e Instalar Dependencias
```bash
git clone https://github.com/tu-usuario/osiiris.git
cd osiiris
npm install
```

### Paso 2: Configuración de Variables de Entorno
Copia el archivo `.env.example` a `.env` (o crea un archivo nuevo `.env` en la raíz) y completa todas las variables según el [Diccionario de Variables de Entorno](#3-diccionario-de-variables-de-entorno-env).

### Paso 3: Configuración Base de Datos (Seed Inicial)
Se requiere una base de datos PostgreSQL limpia. En lugar de ejecutar migraciones pesadas a través de ORMs, utiliza el script proporcionado en `database/seed.sql` para inicializar el esquema completo y definir configuraciones:

```bash
# Asume que DATABASE_URL ya está correctamente configurada en tu bash o `.env`
npm run db:seed
```
*Este comando inicializará todas las tablas (User, Product, Order, etc.), disparadores, y la fundamental línea única de `SystemSettings`.*

### Paso 4: Ejecución en Modo Desarrollo
Inicia el servidor de desarrollo local:
```bash
npm run dev
```

La aplicación estará activa de inmediato en `http://localhost:3000`.

---

## 3. Diccionario de Variables de Entorno (`.env`)

Reúne y configura correctamente las siguientes variables obligatorias para la funcionalidad cruzada del ecosistema OSIIRIS:

| Categoría | Variable | Descripción |
| :--- | :--- | :--- |
| **Database** | `DATABASE_URL` | Cadena general de conexión a tu DB PostgreSQL. |
| | `DIRECT_URL` | Cadena directa TCP requerida para ejecutar migraciones locales de forma segura. |
| **Authentication** | `AUTH_SECRET` | Llave criptográfica empleada por Auth.js para la firma JWT. Gérala con `npx auth secret`. |
| | `AUTH_URL` | URL Canónica del dominio principal. Requerida por Auth.js. Ej: `https://osiiris.com` o `http://localhost:3000` |
| | `NEXTAUTH_URL` | URL Canónica complementaria (sin guion bajo o `NEXT_AUTH_URL`) requerida por Vercel para compatibilidad base. Su valor es idéntico a `AUTH_URL`. |
| | `GOOGLE_CLIENT_ID` | Identificador público provisto por Google Cloud Platform. |
| | `GOOGLE_CLIENT_SECRET` | Llave privada provista por GCP para habilitar flujo OAuth 2.0. |
| **Payments** | `NEXT_PUBLIC_PAYPAL_CLIENT_ID` | ID público de servidor App de PayPal Developer (Expuesta). |
| | `PAYPAL_CLIENT_SECRET` | Llave privativa (Backend) de verificación y captura de órdenes PayPal. |
| | `BINANCE_API_KEY` | Clave proveniente de tu Portal de Comercios de Binance para generar URLs criptográficas de pago. |
| | `BINANCE_SECRET_KEY` | Clave secreta SHA-512 vital para la firma HMAC-SHA512 del API v3 de Binance Pay. |
| **Storage** | `BLOB_READ_WRITE_TOKEN` | Token primario de acceso para almacenar el catálogo en **Vercel Blob**. |
| | `CLOUDINARY_URL` | URI de la cuenta de Cloudinary (`cloudinary://...`) exclusiva para alojamiento de recibos y transferencias manuales. |
| **Security** | `UPSTASH_REDIS_REST_URL` | Endpoint provisto por Upstash para las políticas de Rate Limiting y anti-bruteforce. |
| | `UPSTASH_REDIS_REST_TOKEN` | REST Token del cluster temporal remoto Upstash Redis. |
| | `CRON_SECRET` | Contraseña (`Bearer`) de autorización necesaria para golpear endpoints Cron o endpoints API limitados. |
| **Email** | `SMTP_USER` | Identidad saliente del proveedor SMPT de notificaciones (Ej: `ventas@osiiris.com`). |
| | `SMTP_PASSWORD` | App Password autorizado en el panel de tu mail host (Nunca usar password regular). |
| | `EMAIL_FROM` | Alias del Remitente usado en la cabecera del correo SMTP. (Ej: `OSIIRIS <ventas@osiiris.com>`) |
| **Public** | `NEXT_PUBLIC_WHATSAPP_NUMBER` | Formato numérico crudo interurbano (Ej: `584120000000`). Enrutado por botones flotantes globales. |
| | `NEXT_PUBLIC_ENV` | Entorno de desarrollo para control de flujos visuales (`development` o `production`). |

---

## 4. Arquitectura de Datos y Medios

El sistema está configurado para la máxima optimización fiscal sin mermar en diseño:

- **Estrategia Dual de Alojamiento:**
  Los **activos estáticos** permanentes o del núcleo del catálogo (Imágenes HD, banners) se almacenan en **Vercel Blob** aprovechando la infraestructura global Edge nativa a fin de conseguir la tasa de rebote más baja posible.
  En contrapartida, archivos efímeros cargados masivamente por los usuarios **(Comprobantes de pago Zinli, Transferencias bancarias y recibos)** tienen su subida re-rutada hacia **Cloudinary**. Esta división mantiene el costo operativo local blindado.

- **Inventario de Mantenimiento Pasivo (Lazy Cleanup):**
  La persistencia del stock se administra de modo orgánico. Retiramos programadores cronometrados fijos que penalizan métricas en plataformas como Vercel y lo sustituimos por _Lazy Cleanup_. El flujo de órdenes (`createOrder`) pre-reserva stock al instante, y durante la navegación estándar (ej: carga del Admin) la regla auxiliar `ensureInventoryIntegrity()` remueve silenciosamente órdenes con pago no materializado que superen los **30 minutos** retornando la mercancía perimetralmente con un `Rollback`.

---

## 5. Comandos Útiles

Dentro de `package.json`, la consola interactúa con las siguientes secuencias optimizadas de NPM:

- `npm run dev`: Inicia el servidor de prueba local con Fast Refresh (Turbopack).
- `npm run dev:clean`: Purga las ramificaciones cacheadas duras (`.next`) del Turbopack previo para forzar una reinicialización pura de servidor y tipos (Altamente útil en reestructuración de React Context).
- `npm run build`: Empaqueta perfiles compilados y archivos estáticos listos para enviar a red global.
- `npm run lint`: Ejecuta el analizador sintáctico de ESLint mitigando errores severos y verificando convención de sintaxis Next.JS/React.
- `npm run db:seed`: Corre en comando interactivo SQL las fundaciones y los datos demográficos básicos para el ecosistema (`database/seed.sql`).
- Comandos de Test (`jest`): `npm run test`, `npm run test:watch`, y `test:coverage`.

---

## 6. Despliegue en Vercel

OSIIRIS fue concebido para alojarse sin fricciones como Hobby Project o Pro. Pasos de acción post-Push a GitHub:

1. Importa el proyecto desde Vercel Dashboard a un espacio nuevo.
2. Inyecta absolutamente todas las variables del `.env` indicadas en el Diccionario previo dentro del segmento *Environment Variables*.
3. **Manejo de Crons**: OSIIRIS opera a la máxima capacidad mediante el 'Mantenimiento de Inventario Pasivo', resultando en la exterminación preventiva de parámetros recurrentes en `vercel.json`. Esto evita los bloqueos del plan gratuito en Vercel derivados de excederse de cuotas del crontab. El sistema se depurará automáticamente de forma autosustentable al ser operado administrativamente.

---

## 7. Estándares de Código

Esta es una obra arquitectónica digital y exigimos que se respete por todos los posibles desarrolladores (Agentes o Empleados) que deseen extender partes del código modular de manera indefinida.

Céntrate primariamente a las lecturas constantes de los **"Agent Files"**:

- **`AGENT.md`**: Es la Biblia Funcional. Especifica los convenios estrictos en cómo debe estar nombrado un archivo, cómo se restringen y dividen los accesos jerárquicos (ADMIN vs STAFF), cómo ejecutar sentencias directas de PG y todas las normativas base de NextAuth que gobiernan los formularios perimetrales (OAuth Google vs Custom Credentials).
- **`UI_STYLE_GUIDE.md`**: Detalla qué fuentes emplear, por qué nunca se deben aplicar márgenes forzosamente sin justificación y cómo los espacios perimetrales o los gradientes HSL logran construir el efecto **Liquid Glass**.

Ningún PR de implementación que desafíe estas políticas formales será ratificado de cara a la rama de producción (`main`).
